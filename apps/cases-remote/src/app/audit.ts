// 审计页单独暴露：它在 host 的 /audit 路径下，不在 /cases 下面，
// 所以不能并进 ./routes，单独一个 federation 入口。
export { AuditLogComponent } from '@risk-ops/features-cases';
