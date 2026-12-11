import asyncHandler from '../../utils/asyncHandler.js';
import { getDashboard, getReport, pdfReport, xlsxReport } from './service.js';

export const dashboard = asyncHandler(async (req, res) => res.json({ success: true, message: 'Dashboard retrieved successfully', data: await getDashboard(req.validatedQuery), meta: null }));
export const report = asyncHandler(async (req, res) => {
  const data = await getReport(req.params.reportType, req.validatedQuery);
  if (req.validatedQuery.format === 'xlsx') { res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); res.attachment(`${req.params.reportType}-report.xlsx`); return res.send(await xlsxReport(data)); }
  if (req.validatedQuery.format === 'pdf') { res.type('application/pdf'); res.attachment(`${req.params.reportType}-report.pdf`); return res.send(await pdfReport(data)); }
  return res.json({ success: true, message: 'Report retrieved successfully', data, meta: null });
});
