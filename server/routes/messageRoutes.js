import express from 'express';
import {
  sendMessage,
  getMessages,
  updateMessage,
  deleteMessage,
} from '../controllers/messageController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);
router.post('/', sendMessage);
router.get('/:senderId/:receiverId', getMessages);
router.put('/:messageId', updateMessage);
router.delete('/:messageId', deleteMessage);

export default router;