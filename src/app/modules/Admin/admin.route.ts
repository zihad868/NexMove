import express from 'express';
import { AdminController } from './admin.controller';

const router = express.Router();

router.get('/customers', AdminController.getAllCustomers);

router.get('/earnings/summary', AdminController.getEarningsSummary);
router.get('/earnings/trend', AdminController.getEarningsTrend);
router.get('/earnings/breakdown', AdminController.getRevenueBreakdown);
router.get('/earnings/transactions', AdminController.getTransactions);

export const AdminRoutes = router; 
