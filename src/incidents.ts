// Lab fixtures. No command, filesystem path or hostname is used outside the simulator.
export type Level = 'Beginner' | 'Intermediate' | 'Advanced'
export type Spec = {
  id: number
  title: string
  service: string
  skill: string
  unit: string
  host: string
  brief: string
  change: string
  logs: string[]
  probe: string[]
  clue: string
  diagnosis: string
  fix: string
  prevention: string
  repair: string[]
  file?: string
  before?: string
  after?: string
  level: Level
  code: string
  status: string
  node: string
}
type Scenario = Omit<Spec, 'id' | 'code' | 'level' | 'status'> & { status?: string }
const scenarios: Scenario[] = [
  {
    title: 'Nginx 502 Bad Gateway',
    service: 'Checkout API',
    skill: 'Nginx',
    unit: 'checkout',
    host: 'edge-01',
    node: 'Nginx',
    brief:
      'Shoppers can browse products, but every checkout request returns 502. Restore the checkout route and verify it through the gateway.',
    change: 'Checkout v2.4 rolled out to the application fleet.',
    logs: [
      'connect() failed (111: Connection refused) while connecting to upstream',
      'POST /checkout → 502   upstream: http://127.0.0.1:3000/checkout',
      'checkout[814]: Listening on 127.0.0.1:3001',
    ],
    probe: [
      'systemctl status nginx',
      'systemctl status checkout',
      'ss -tulpn',
      'tail -n 50 /var/log/nginx/error.log',
      'curl http://localhost:3001/health',
      'cat /etc/nginx/sites-enabled/checkout',
    ],
    clue: 'A gateway can be healthy while its upstream is unreachable. Compare the listening socket with the address Nginx uses.',
    file: '/etc/nginx/sites-enabled/checkout',
    before:
      'server {\n    listen 80;\n    server_name checkout.local;\n\n    location / {\n        proxy_pass http://127.0.0.1:3000;\n    }\n}',
    after: '3001',
    diagnosis:
      'Checkout moved to port 3001 during deployment. The gateway was still forwarding requests to 3000.',
    fix: 'Change the proxy_pass port from 3000 to 3001. Save, validate the file, reload Nginx, then verify the gateway.',
    repair: ['nginx -t', 'systemctl reload nginx'],
    prevention:
      'Generate the upstream and application port from one setting. Test checkout through Nginx after every deployment.',
    status: '502 Bad Gateway',
  },
  {
    title: 'Disk space completely full',
    service: 'Log collector',
    skill: 'Linux',
    unit: 'collector',
    host: 'logs-02',
    node: 'Storage',
    brief:
      'The collector stopped writing events. Find the file filling the root volume, reclaim space and bring ingestion back online.',
    change: 'Debug logging enabled on the collector.',
    logs: [
      'collector: write failed: ENOSPC',
      '/var/log/collector/debug.log grew to 27G',
      'collector.service: failed to start',
    ],
    probe: ['df -h', 'du -sh /var/log/*', 'ls -lh /var/log/collector', 'journalctl -u collector'],
    clue: 'Check filesystem capacity before restarting. Compare log directory sizes and inspect the largest file.',
    diagnosis:
      'An unbounded debug log consumed every free block on the root volume. The collector exited when writes failed.',
    fix: 'The simulated debug log is disposable. Truncate just that file, then restart the collector.',
    repair: ['truncate -s 0 /var/log/collector/debug.log', 'systemctl restart collector'],
    prevention: 'Rotate logs, limit retention and alert before the disk reaches 90% capacity.',
  },
  {
    title: 'Docker container stopped',
    service: 'Inventory API',
    skill: 'Docker',
    unit: 'inventory',
    host: 'docker-01',
    node: 'Docker',
    brief:
      'Product pages have stopped showing stock levels. Check the container lifecycle and restore inventory lookups.',
    change: 'Container host completed a maintenance reboot.',
    logs: [
      'inventory: received SIGTERM',
      'inventory exited with code 0',
      'docker: restart policy is set to no',
    ],
    probe: ['docker ps', 'docker ps -a', 'docker logs inventory', 'docker inspect inventory'],
    clue: 'The normal container list hides stopped processes. Include exited containers and check the last exit code.',
    diagnosis: 'The host reboot stopped the inventory container. Its restart policy left it offline.',
    fix: 'Start the existing inventory container and verify the inventory endpoint.',
    repair: ['docker start inventory'],
    prevention: 'Use an appropriate restart policy and a service health check.',
  },
  {
    title: 'Application on the wrong port',
    service: 'Catalog API',
    skill: 'Networking',
    unit: 'catalog',
    host: 'app-03',
    node: 'Application',
    brief:
      'The load balancer targets port 8080. Find out why the new catalog release fails its health check. Keep the target group unchanged.',
    change: 'A new environment file was deployed.',
    logs: ['health probe to 10.0.1.3:8080 failed', 'catalog: listening on 0.0.0.0:8081'],
    probe: ['ss -tulpn', 'cat /etc/catalog.env', 'curl http://localhost:8081/health'],
    clue: 'Compare the required target port with the socket that the application actually opened.',
    file: '/etc/catalog.env',
    before: 'PORT=8081\nLOG_LEVEL=info',
    after: 'PORT=8080',
    diagnosis:
      'A new environment file configured the catalog process to listen on 8081 instead of the target port 8080.',
    fix: 'Set PORT=8080 in the environment file and restart the service.',
    repair: ['systemctl restart catalog'],
    prevention: 'Validate service ports against target group configuration in CI.',
  },
  {
    title: 'Linux service failed to start',
    service: 'Mail worker',
    skill: 'Linux',
    unit: 'mailer',
    host: 'worker-01',
    node: 'Application',
    brief:
      'Order confirmations are piling up. The worker failed immediately after a service unit update. Restore delivery.',
    change: 'Systemd unit updated for the mailer.',
    logs: [
      'mailer.service: Failed at step EXEC',
      '/opt/mail/sender: No such file or directory',
      'Main process exited, status=203/EXEC',
    ],
    probe: [
      'systemctl status mailer',
      'journalctl -u mailer',
      'ls /opt/mail',
      'cat /etc/systemd/system/mailer.service',
    ],
    clue: 'Check the executable in the unit file against the actual contents of /opt/mail.',
    file: '/etc/systemd/system/mailer.service',
    before: '[Unit]\nDescription=Mail worker\n[Service]\nExecStart=/opt/mail/sender\nRestart=on-failure',
    after: 'ExecStart=/opt/mail/mailer',
    diagnosis: 'The unit referenced a binary named sender. The installed binary is mailer.',
    fix: 'Set ExecStart=/opt/mail/mailer. Save, reload systemd units, then restart the worker.',
    repair: ['systemctl daemon-reload', 'systemctl restart mailer'],
    prevention: 'Validate unit paths during packaging and test the systemd unit on a staging host.',
  },
  {
    title: 'Jenkins cannot fetch a branch',
    service: 'Release pipeline',
    skill: 'Jenkins',
    unit: 'jenkins',
    host: 'build-01',
    node: 'Jenkins',
    brief:
      'The release pipeline fails before the build starts. Investigate source checkout and run a successful simulated build.',
    change: 'Repository default branch renamed.',
    logs: [
      'Fetching changes from origin',
      'fatal: couldn’t find remote ref refs/heads/master',
      'Finished: FAILURE',
    ],
    probe: ['cat /var/log/jenkins.log', 'git branch -r', 'cat Jenkinsfile'],
    clue: 'Compare the branch that exists on the remote with the branch selected in the pipeline.',
    file: '/home/ops/Jenkinsfile',
    before:
      "pipeline {\n  agent any\n  stages {\n    stage('Checkout') {\n      steps {\n        git branch: 'master', url: 'https://repo.local/shop.git'\n      }\n    }\n  }\n}",
    after: "branch: 'main'",
    diagnosis: 'Jenkins requested master. Only main exists on the simulated remote.',
    fix: 'Change the branch in the Jenkinsfile to main, then trigger a new build.',
    repair: ['jenkins build release'],
    prevention: 'Use the SCM branch configured by the job or validate the branch before checkout.',
  },
  {
    title: 'MySQL connection failure',
    service: 'Orders API',
    skill: 'MySQL',
    unit: 'orders',
    host: 'app-04',
    node: 'MySQL',
    brief:
      'Customers cannot retrieve orders. The database was migrated this morning and the application now reports connection errors.',
    change: 'MySQL primary migrated from db-old to db-02.',
    logs: ['orders: ECONNREFUSED db-old:3306', 'mysql: ready for connections on db-02:3306'],
    probe: ['cat /etc/orders.env', 'mysqladmin -h db-02 ping', 'journalctl -u orders'],
    clue: 'Confirm which database host is answering requests. Compare it with the connection target in the environment file.',
    file: '/etc/orders.env',
    before: 'DB_HOST=db-old\nDB_PORT=3306\nDB_NAME=orders',
    after: 'DB_HOST=db-02',
    diagnosis: 'The application kept the old database hostname after the primary migrated to db-02.',
    fix: 'Set DB_HOST=db-02 and restart the orders service.',
    repair: ['systemctl restart orders'],
    prevention: 'Use a stable database alias and test application connectivity after failover.',
  },
  {
    title: 'High CPU usage',
    service: 'Search API',
    skill: 'Monitoring',
    unit: 'search',
    host: 'search-02',
    node: 'EC2 instance',
    brief:
      'Search requests time out. Identify and suspend the nonessential batch job without taking down the search service.',
    change: 'A scheduled index rebuild started during peak traffic.',
    logs: ['search: p95 latency exceeded 5 seconds', 'batch-indexer: full rebuild in progress, PID 7421'],
    probe: ['top', 'ps aux', 'systemctl status search', 'journalctl -u batch-indexer'],
    clue: 'Find the process consuming most of the CPU. Stop only the background workload.',
    diagnosis: 'An unthrottled batch index rebuild starved the search API of CPU time.',
    fix: 'Stop the batch-indexer unit. Leave the search service running.',
    repair: ['systemctl stop batch-indexer'],
    prevention: 'Schedule rebuilds outside peak hours and set a CPU quota for the batch unit.',
    status: '504 Gateway Timeout',
  },
  {
    title: 'Docker port mapping error',
    service: 'Payments API',
    skill: 'Docker',
    unit: 'payments',
    host: 'docker-02',
    node: 'Docker',
    brief:
      'The gateway expects port 9000 on the host. Payments listens on 3000 inside its container. Trace the port mapping.',
    change: 'Payments compose stack recreated.',
    logs: ['proxy: upstream 127.0.0.1:9000 refused connection', 'payments: listening on :3000'],
    probe: ['docker ps', 'docker logs payments', 'cat compose.yaml'],
    clue: 'Compose maps a host port to a container port. Inspect the left side of the mapping.',
    file: '/home/ops/compose.yaml',
    before: 'services:\n  payments:\n    image: payments:v3\n    ports:\n      - "9001:3000"',
    after: '9000:3000',
    diagnosis: 'The container exposed port 9001 on the host, but the gateway addressed 9000.',
    fix: 'Map 9000:3000 and recreate the compose service.',
    repair: ['docker compose up -d'],
    prevention: 'Smoke-test the published host port after every compose change.',
  },
  {
    title: 'Security group mismatch',
    service: 'Internal API',
    skill: 'AWS',
    unit: 'internal',
    host: 'cloud-01',
    node: 'Load balancer',
    brief:
      'Only the load balancer should reach the API on TCP 8443. Inspect the existing source group and repair the private rule.',
    change: 'A new load balancer replaced the previous group.',
    logs: ['flow log: REJECT src=sg-alb dst=sg-api port=8443', 'target: TimedOut'],
    probe: ['aws ec2 describe-security-groups', 'cat security.tf', 'ss -tulpn'],
    clue: 'Compare the inbound source group with the active load balancer. Preserve the private network boundary.',
    file: '/home/ops/security.tf',
    before:
      'resource "aws_vpc_security_group_ingress_rule" "api" {\n  security_group_id = "sg-api"\n  referenced_security_group_id = "sg-old"\n  ip_protocol = "tcp"\n  from_port = 8443\n  to_port = 8443\n}',
    after: '"sg-alb"',
    diagnosis: 'The API allowed traffic from a retired group. Its current load balancer belongs to sg-alb.',
    fix: 'Replace sg-old with sg-alb only. Check the Terraform plan, then apply the change.',
    repair: ['terraform plan', 'terraform apply'],
    prevention:
      'Reference the load balancer group directly from infrastructure code and test the private path.',
    status: '504 Gateway Timeout',
  },
  {
    title: 'Kubernetes CrashLoopBackOff',
    service: 'Reviews API',
    skill: 'Kubernetes',
    unit: 'reviews',
    host: 'cluster-01',
    node: 'Kubernetes',
    brief:
      'A new pod restarts every few seconds. Use its previous logs to identify the missing runtime setting.',
    change: 'Reviews deployment lost an environment entry.',
    logs: [
      'Back-off restarting failed container reviews',
      'FATAL: CACHE_URL missing',
      'Service cache.default.svc listening on 6379',
    ],
    probe: [
      'kubectl get pods',
      'kubectl logs reviews-7dc --previous',
      'kubectl describe pod reviews-7dc',
      'kubectl get svc',
    ],
    clue: 'The last container exit explains the missing variable. Check the service name and port for the cache.',
    diagnosis:
      'The new deployment omitted CACHE_URL. Startup failed before the readiness probe could succeed.',
    fix: 'Set CACHE_URL on the reviews deployment to redis://cache:6379 and check the rollout.',
    repair: [
      'kubectl set env deployment/reviews CACHE_URL=redis://cache:6379',
      'kubectl rollout status deployment/reviews',
    ],
    prevention: 'Validate required environment values before rollout and keep a startup probe.',
  },
  {
    title: 'Failed rolling deployment',
    service: 'Accounts API',
    skill: 'Kubernetes',
    unit: 'accounts',
    host: 'cluster-02',
    node: 'Kubernetes',
    brief: 'A rollout is stuck. Restore the last known healthy release without deleting the deployment.',
    change: 'Accounts revision 19 released to production.',
    logs: [
      'deployment/accounts exceeded its progress deadline',
      'accounts:v19 readiness probe failed',
      'revision 18 previously healthy',
    ],
    probe: [
      'kubectl rollout history deployment/accounts',
      'kubectl get pods',
      'kubectl describe deployment accounts',
    ],
    clue: 'Look at the rollout history for the previous working revision. Kubernetes can restore it.',
    diagnosis: 'Revision 19 failed readiness checks. Revision 18 was the last healthy template.',
    fix: 'Undo the last rollout and wait for the replacement replicas to become ready.',
    repair: ['kubectl rollout undo deployment/accounts', 'kubectl rollout status deployment/accounts'],
    prevention: 'Use a canary and stop the rollout automatically if readiness fails.',
  },
  {
    title: 'Database pool exhausted',
    service: 'Booking API',
    skill: 'MySQL',
    unit: 'booking',
    host: 'db-client-01',
    node: 'MySQL',
    brief:
      'Four identical API replicas share 100 database slots. Leave exactly 20 slots for maintenance and distribute the remainder equally.',
    change: 'API scaled from two replicas to four.',
    logs: [
      'mysql: too many connections',
      'connection pool: timeout after 5000ms',
      '4 replicas requested 40 connections each',
    ],
    probe: ['cat /etc/booking.env', 'mysqladmin status', 'journalctl -u booking'],
    clue: 'Subtract the reserved connections from the server limit, then divide by the number of replicas.',
    file: '/etc/booking.env',
    before: 'REPLICAS=4\nPOOL_MAX=40\nPOOL_TIMEOUT_MS=5000',
    after: 'POOL_MAX=20',
    diagnosis: 'The combined pool limit was 160. Four pools of 20 fit the available 80 connections.',
    fix: 'Set POOL_MAX=20 per replica and roll out the new configuration.',
    repair: ['systemctl restart booking'],
    prevention: 'Budget connections against the maximum replica count and alert on pool wait time.',
  },
  {
    title: 'Load balancer health check',
    service: 'Gateway fleet',
    skill: 'AWS',
    unit: 'gateway',
    host: 'cloud-02',
    node: 'Load balancer',
    brief:
      'Every gateway target is marked unhealthy, yet the servers respond directly. Repair the health probe without weakening its success criteria.',
    change: 'Gateway v4 moved its readiness endpoint.',
    logs: [
      'ELB-HealthChecker GET /health 404',
      'gateway: readiness on /ready 200',
      'Target.ResponseCodeMismatch',
    ],
    probe: ['aws elbv2 describe-target-health', 'curl http://localhost:8080/ready', 'cat target.tf'],
    clue: 'Compare the path requested by the load balancer to the readiness endpoint on the gateway.',
    file: '/home/ops/target.tf',
    before:
      'resource "aws_lb_target_group" "api" {\n  port = 8080\n  protocol = "HTTP"\n  health_check {\n    path = "/health"\n    matcher = "200"\n  }\n}',
    after: '"/ready"',
    diagnosis: 'The load balancer probed a retired URL. The new gateway exposes /ready.',
    fix: 'Change the health check path to /ready. Inspect the plan and apply it.',
    repair: ['terraform plan', 'terraform apply'],
    prevention: 'Keep health endpoints stable across releases and monitor target health after deploys.',
  },
  {
    title: 'Multi-service outage',
    service: 'Storefront',
    skill: 'Docker',
    unit: 'storefront',
    host: 'store-01',
    node: 'Docker',
    brief:
      'The storefront and its queue workers failed after maintenance. Restore the dependency first, then recover both consumers.',
    change: 'A maintenance window interrupted the service stack.',
    logs: [
      'redis: stopped by maintenance',
      'worker: redis:6379 refused connection',
      'storefront: no healthy worker available',
    ],
    probe: ['docker ps -a', 'docker logs worker', 'docker logs storefront', 'docker logs redis'],
    clue: 'Follow dependency order. The queue needs a cache and the web service needs a healthy queue.',
    diagnosis:
      'Redis did not return after maintenance. Workers exited before the store could reconnect to its queue.',
    fix: 'Start Redis, recover the worker, then restart the storefront.',
    repair: ['docker start redis', 'docker restart worker', 'docker restart storefront'],
    prevention: 'Configure dependency-aware startup, bounded retries and health-based restart policies.',
  },
]
export const incidents: Spec[] = scenarios.map((s, i) => ({
  ...s,
  id: i + 1,
  code: 'INC-' + String(i + 1).padStart(3, '0'),
  level: i < 5 ? 'Beginner' : i < 10 ? 'Intermediate' : 'Advanced',
  status: s.status || '503 Service Unavailable',
}))
export const spec = (id: number) => incidents[id - 1] || incidents[0]
export const todayIncident = () => 1 + (Math.floor(Date.now() / 86400000) % incidents.length)
