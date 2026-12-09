import Delegate from '../models/delegate.js';
import Volunteer from '../models/Volunteer.js';
import Registration from '../models/Registration.js';
import Payment from '../models/Payment.js';

export const getDashboardStats = async (req, res) => {
  try {
    const conferenceId = req.conference._id;
    const [totalDelegates, totalVolunteers, schools, countries, committees, recentDelegates, recentVolunteers,
      confirmedRegistrations, pendingRegistrations, verifiedPayments, pendingPayments] = await Promise.all([
      Delegate.countDocuments({ conferenceId }),
      Volunteer.countDocuments({ conferenceId }),
      Delegate.distinct('school', { conferenceId }),
      Delegate.distinct('country', { conferenceId }),
      Delegate.distinct('committee', { conferenceId }),
      Delegate.find({ conferenceId }).sort({ createdAt: -1 }).limit(5).select('delegateId name createdAt'),
      Volunteer.find({ conferenceId }).sort({ createdAt: -1 }).limit(5).select('volunteerId name role createdAt'),
      Registration.countDocuments({ conferenceId, status: 'verified' }),
      Registration.countDocuments({ conferenceId, status: { $in: ['pending', 'paid'] } }),
      Payment.countDocuments({ conferenceId, status: 'success' }),
      Payment.countDocuments({ conferenceId, status: 'pending' }),
    ]);

    const activity = [
      ...recentDelegates.map((item) => ({ type: 'delegate', label: `${item.name} joined the registry`, id: item.delegateId, createdAt: item.createdAt })),
      ...recentVolunteers.map((item) => ({ type: 'volunteer', label: `${item.name} joined the team`, id: item.volunteerId, createdAt: item.createdAt })),
    ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 8);

    res.json({ totalDelegates, totalVolunteers, schools: schools.length, countries: countries.length, committees: committees.length, confirmedRegistrations, pendingRegistrations, verifiedPayments, pendingPayments, activity });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};