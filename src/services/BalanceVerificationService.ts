import { MonitoringService } from './MonitoringService';
import User from '../models/User';
import TransactionHistory from '../models/TransactionHistory';

export interface BalanceVerificationResult {
  userId: string;
  isBalanced: boolean;
  expectedBalance: number;
  actualBalance: number;
  discrepancy: number;
  transactions: Array<{
    id: string;
    type: string;
    amount: number;
    balance_before: number;
    balance_after: number;
    timestamp: Date;
  }>;
  issues: string[];
  verifiedAt: Date;
}

export interface BalanceAuditReport {
  totalUsers: number;
  balancedUsers: number;
  unbalancedUsers: number;
  totalDiscrepancy: number;
  averageDiscrepancy: number;
  issuesByType: Record<string, number>;
  generatedAt: Date;
}

export class BalanceVerificationService {
  private static instance: BalanceVerificationService;
  private monitoringService: MonitoringService;

  private constructor() {
    this.monitoringService = MonitoringService.getInstance();
  }

  public static getInstance(): BalanceVerificationService {
    if (!BalanceVerificationService.instance) {
      BalanceVerificationService.instance = new BalanceVerificationService();
    }
    return BalanceVerificationService.instance;
  }

  public async verifyUserBalance(userId: string): Promise<BalanceVerificationResult> {
    try {
      // Get user current balance
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const actualBalance = user.balance;

      // Get all transactions for this user
      const transactions = await TransactionHistory.find({ user_id: userId })
        .sort({ created_at: 1 });

      // Calculate expected balance from transaction history
      let expectedBalance = 0;
      const issues: string[] = [];
      const transactionDetails: BalanceVerificationResult['transactions'] = [];

      for (const transaction of transactions) {
        const beforeBalance = expectedBalance;
        expectedBalance = transaction.balance_after;

        // Verify transaction consistency
        const calculatedAfter = this.calculateBalanceAfter(transaction, beforeBalance);

        if (Math.abs(calculatedAfter - transaction.balance_after) > 0.01) {
          issues.push(`Transaction ${transaction._id} has inconsistent balance calculation`);
        }

        transactionDetails.push({
          id: transaction._id.toString(),
          type: transaction.type,
          amount: transaction.amount,
          balance_before: transaction.balance_before,
          balance_after: transaction.balance_after,
          timestamp: transaction.created_at
        });
      }

      const discrepancy = actualBalance - expectedBalance;
      const isBalanced = Math.abs(discrepancy) < 0.01;

      // Additional checks
      if (expectedBalance < 0) {
        issues.push('Calculated balance went negative');
      }

      if (transactions.length === 0 && actualBalance !== 0) {
        issues.push('User has balance but no transactions');
      }

      const result: BalanceVerificationResult = {
        userId,
        isBalanced,
        expectedBalance,
        actualBalance,
        discrepancy,
        transactions: transactionDetails,
        issues,
        verifiedAt: new Date()
      };

      // Log verification result
      this.monitoringService.captureMessage(
        `Balance verification for user ${userId}`,
        isBalanced ? 'info' : 'warning',
        {
          isBalanced,
          discrepancy,
          transactionCount: transactions.length,
          issuesCount: issues.length
        }
      );

      return result;
    } catch (error) {
      console.error(`Error verifying balance for user ${userId}:`, error);
      this.monitoringService.recordError(error as Error, { userId, operation: 'balance_verification' });
      throw error;
    }
  }

  public async verifyAllBalances(): Promise<BalanceAuditReport> {
    try {
      const users = await User.find({}, '_id');
      let balancedUsers = 0;
      let unbalancedUsers = 0;
      let totalDiscrepancy = 0;
      const issuesByType: Record<string, number> = {};

      for (const user of users) {
        const result = await this.verifyUserBalance(user._id.toString());

        if (result.isBalanced) {
          balancedUsers++;
        } else {
          unbalancedUsers++;
          totalDiscrepancy += Math.abs(result.discrepancy);
        }

        // Count issues by type
        for (const issue of result.issues) {
          const issueType = this.categorizeIssue(issue);
          issuesByType[issueType] = (issuesByType[issueType] || 0) + 1;
        }
      }

      const report: BalanceAuditReport = {
        totalUsers: users.length,
        balancedUsers,
        unbalancedUsers,
        totalDiscrepancy,
        averageDiscrepancy: unbalancedUsers > 0 ? totalDiscrepancy / unbalancedUsers : 0,
        issuesByType,
        generatedAt: new Date()
      };

      // Log audit report
      this.monitoringService.captureMessage(
        'Balance audit completed',
        unbalancedUsers > 0 ? 'warning' : 'info',
        {
          totalUsers: users.length,
          balancedUsers,
          unbalancedUsers,
          totalDiscrepancy,
          issueTypes: Object.keys(issuesByType).length
        }
      );

      return report;
    } catch (error) {
      console.error('Error running balance audit:', error);
      this.monitoringService.recordError(error as Error, { operation: 'balance_audit' });
      throw error;
    }
  }

  public async repairBalance(userId: string, expectedBalance: number): Promise<boolean> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new Error('User not found');
      }

      const discrepancy = expectedBalance - user.balance;

      if (Math.abs(discrepancy) < 0.01) {
        return true; // Already correct
      }

      // Update user balance
      user.balance = expectedBalance;
      await user.save();

      // Create adjustment transaction
      const adjustmentTransaction = new TransactionHistory({
        user_id: userId,
        type: 'admin_adjustment',
        amount: discrepancy,
        balance_before: user.balance - discrepancy,
        balance_after: expectedBalance,
        description: `Balance correction: ${discrepancy > 0 ? '+' : ''}${discrepancy}`,
        reference_type: 'admin',
        ip_address: 'system',
        user_agent: 'BalanceVerificationService'
      });

      await adjustmentTransaction.save();

      this.monitoringService.captureMessage(
        `Balance repaired for user ${userId}`,
        'info',
        {
          discrepancy,
          newBalance: expectedBalance,
          transactionId: adjustmentTransaction._id
        }
      );

      return true;
    } catch (error) {
      console.error(`Error repairing balance for user ${userId}:`, error);
      this.monitoringService.recordError(error as Error, { userId, operation: 'balance_repair' });
      throw error;
    }
  }

  public async getBalanceHistory(userId: string, limit: number = 50): Promise<any[]> {
    try {
      const transactions = await TransactionHistory.find({ user_id: userId })
        .sort({ created_at: -1 })
        .limit(limit);

      return transactions.map(t => ({
        id: t._id,
        type: t.type,
        amount: t.amount,
        balance_before: t.balance_before,
        balance_after: t.balance_after,
        description: t.description,
        timestamp: t.created_at,
        reference: t.reference_id ? {
          id: t.reference_id,
          type: t.reference_type
        } : null
      }));
    } catch (error) {
      console.error(`Error fetching balance history for user ${userId}:`, error);
      throw error;
    }
  }

  public async validateTransactionConsistency(transactionId: string): Promise<{
    isValid: boolean;
    issues: string[];
    expectedBalance: number;
  }> {
    try {
      const transaction = await TransactionHistory.findById(transactionId);
      if (!transaction) {
        throw new Error('Transaction not found');
      }

      // Get all transactions before this one
      const previousTransactions = await TransactionHistory.find({
        user_id: transaction.user_id,
        created_at: { $lt: transaction.created_at }
      }).sort({ created_at: 1 });

      let expectedBalance = 0;
      const issues: string[] = [];

      for (const prevTx of previousTransactions) {
        expectedBalance = prevTx.balance_after;
      }

      // Check if this transaction's balance_before matches expected
      if (Math.abs(transaction.balance_before - expectedBalance) > 0.01) {
        issues.push(`Balance before (${transaction.balance_before}) doesn't match expected (${expectedBalance})`);
      }

      // Calculate what balance_after should be
      const calculatedAfter = this.calculateBalanceAfter(transaction, expectedBalance);

      if (Math.abs(transaction.balance_after - calculatedAfter) > 0.01) {
        issues.push(`Balance after (${transaction.balance_after}) doesn't match calculated (${calculatedAfter})`);
      }

      return {
        isValid: issues.length === 0,
        issues,
        expectedBalance: calculatedAfter
      };
    } catch (error) {
      console.error(`Error validating transaction ${transactionId}:`, error);
      throw error;
    }
  }

  private calculateBalanceAfter(transaction: any, balanceBefore: number): number {
    switch (transaction.type) {
      case 'deposit':
      case 'win':
        return balanceBefore + transaction.amount;
      case 'withdrawal':
      case 'bet':
      case 'item_purchase':
        return balanceBefore - transaction.amount;
      case 'item_sale':
        return balanceBefore + transaction.amount;
      case 'admin_adjustment':
        return balanceBefore + transaction.amount;
      default:
        return balanceBefore; // No change for unknown types
    }
  }

  private categorizeIssue(issue: string): string {
    if (issue.includes('inconsistent balance')) {
      return 'inconsistent_calculation';
    } else if (issue.includes('negative')) {
      return 'negative_balance';
    } else if (issue.includes('no transactions')) {
      return 'missing_transactions';
    } else {
      return 'other';
    }
  }
}