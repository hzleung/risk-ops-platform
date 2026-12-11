import express from "express";
import { createCasesApiRouter } from '@risk-ops/cases-api';

const app = express();
app.use('/api', createCasesApiRouter());

const port = Number(process.env['PORT'] ?? 3333);
app.listen(port, () => {
  console.log(`Risk Ops API listening on http://localhost:${port}/api/cases`);
});