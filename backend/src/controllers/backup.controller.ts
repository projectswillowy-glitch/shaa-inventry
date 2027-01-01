import { Request, Response } from 'express';
import { getBackupSummaryService, createDatabaseBackupService } from '../services/backup.service';

export async function getBackupSummary(req: Request, res: Response) {
  try {
    const summary = await getBackupSummaryService();
    res.json({ success: true, data: summary });
  } catch (error: any) {
    console.error('Backup summary error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch backup summary' });
  }
}

export async function downloadDatabaseBackup(req: Request, res: Response) {
  try {
    const backupData = await createDatabaseBackupService();
    const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `shaa_backup_${dateStr}.json`;

    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Type', 'application/json');

    const jsonString = JSON.stringify(
      backupData,
      (key, value) => (typeof value === 'bigint' ? value.toString() : value),
      2
    );

    res.send(jsonString);
  } catch (error: any) {
    console.error('Database backup error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to generate database backup' });
  }
}

