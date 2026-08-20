import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { upload, uploadFile } from '../controllers/uploadController.js';

const router = express.Router();

router.use(protect);
router.post('/', upload.single('file'), uploadFile);

export default router;
