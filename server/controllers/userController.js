import User from '../models/User.js';

export const getUsers = async (req, res) => {
  try {
    const currentUserId = req.query.currentUserId;
    const search = req.query.search || '';

    const filter = { _id: { $ne: currentUserId || null } };

    if (search.trim()) {
      filter.$or = [
        { name: { $regex: search.trim(), $options: 'i' } },
        { email: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    const users = await User.find(filter)
      .select('-password')
      .sort({ isOnline: -1, lastSeen: -1, createdAt: -1 });

    return res.status(200).json({ users });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};