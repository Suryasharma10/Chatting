import Message from '../models/Message.js';

export const sendMessage = async (req, res) => {
  try {
    const { senderId, receiverId, text, type = 'text', mediaUrl = '', fileName = '', mimeType = '' } = req.body;

    if (!senderId || !receiverId) {
      return res.status(400).json({ message: 'Sender and receiver are required' });
    }

    const trimmedText = typeof text === 'string' ? text.trim() : '';

    if (!trimmedText && type === 'text') {
      return res.status(400).json({ message: 'Message text is required' });
    }

    const message = await Message.create({
      senderId,
      receiverId,
      text: trimmedText,
      type,
      mediaUrl,
      fileName,
      mimeType,
    });

    return res.status(201).json(message);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { senderId, receiverId } = req.params;

    const messages = await Message.find({
      $or: [
        { senderId, receiverId },
        { senderId: receiverId, receiverId: senderId },
      ],
    })
      .sort({ createdAt: 1 })
      .populate('senderId', 'name email profilePic isOnline lastSeen')
      .populate('receiverId', 'name email profilePic isOnline lastSeen');

    return res.status(200).json(messages);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const updateMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { text, reactions } = req.body;

    const update = {};

    if (typeof text === 'string') {
      update.text = text.trim();
      update.isEdited = true;
    }

    if (reactions) {
      update.reactions = reactions;
    }

    const updatedMessage = await Message.findByIdAndUpdate(messageId, update, { new: true });

    if (!updatedMessage) {
      return res.status(404).json({ message: 'Message not found' });
    }

    return res.status(200).json(updatedMessage);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

export const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const deletedMessage = await Message.findByIdAndDelete(messageId);

    if (!deletedMessage) {
      return res.status(404).json({ message: 'Message not found' });
    }

    return res.status(200).json({ message: 'Message deleted successfully' });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};