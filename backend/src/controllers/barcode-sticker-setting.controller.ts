import { Request, Response } from 'express';
import {
  createBarcodeStickerSetting as createSetting,
  deleteBarcodeStickerSetting as deleteSetting,
  getActiveBarcodeStickerSetting as getActiveSetting,
  listBarcodeStickerSettings as listSettings,
  setDefaultBarcodeStickerSetting as setDefaultSetting,
  updateBarcodeStickerSetting as updateSetting,
} from '../services/barcode-sticker-setting.service';

function validDimensions(data: any) {
  return [data.labelWidthMm, data.labelHeightMm, data.columns, data.barcodeHeightMm]
    .every((value) => value === undefined || (Number.isInteger(Number(value)) && Number(value) > 0)) &&
    [data.topMarginIn, data.leftMarginIn, data.stickerWidthIn, data.stickerHeightIn, data.paperWidthIn, data.paperHeightIn, data.rowGapIn, data.columnGapIn]
      .every((value) => value === undefined || (Number.isFinite(Number(value)) && Number(value) >= 0)) &&
    (data.stickersPerSheet === undefined || (Number.isInteger(Number(data.stickersPerSheet)) && Number(data.stickersPerSheet) > 0));
}

export async function listBarcodeStickerSettings(_req: Request, res: Response) {
  try { res.json({ success: true, data: await listSettings() }); }
  catch (error: any) { res.status(500).json({ success: false, message: error.message }); }
}

export async function getActiveBarcodeStickerSetting(_req: Request, res: Response) {
  try { res.json({ success: true, data: await getActiveSetting() }); }
  catch (error: any) { res.status(500).json({ success: false, message: error.message }); }
}

export async function createBarcodeStickerSetting(req: Request, res: Response) {
  try {
    if (!req.body.name?.trim() || !validDimensions(req.body)) throw new Error('Provide a name and positive whole-number dimensions');
    const setting = await createSetting({ ...req.body, name: req.body.name.trim() });
    res.status(201).json({ success: true, data: setting });
  } catch (error: any) { res.status(400).json({ success: false, message: error.message }); }
}

export async function updateBarcodeStickerSetting(req: Request, res: Response) {
  try {
    if (!validDimensions(req.body)) throw new Error('Dimensions must be positive whole numbers');
    res.json({ success: true, data: await updateSetting(String(req.params.id), req.body) });
  } catch (error: any) { res.status(400).json({ success: false, message: error.message }); }
}

export async function setDefaultBarcodeStickerSetting(req: Request, res: Response) {
  try { res.json({ success: true, data: await setDefaultSetting(String(req.params.id)) }); }
  catch (error: any) { res.status(400).json({ success: false, message: error.message }); }
}

export async function deleteBarcodeStickerSetting(req: Request, res: Response) {
  try { res.json({ success: true, data: await deleteSetting(String(req.params.id)) }); }
  catch (error: any) { res.status(400).json({ success: false, message: error.message }); }
}
