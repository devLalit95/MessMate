import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let refreshPromise;
let logoutInProgress = false;

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error.config;
    const authEndpoint =
      /\/auth\/(login|register|refresh|logout|forgot-password|reset-password)(?:$|\?)/.test(
        request?.url || '',
      );

    if (
      error.response?.status !== 401 ||
      !request ||
      request._authRetry ||
      logoutInProgress ||
      authEndpoint
    ) {
      return Promise.reject(error);
    }

    request._authRetry = true;
    try {
      refreshPromise ??= api
        .post('/auth/refresh')
        .finally(() => {
          refreshPromise = undefined;
        });
      await refreshPromise;
      return api(request);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  },
);

export async function login(credentials) {
  logoutInProgress = false;
  const response = await api.post('/auth/login', credentials);
  return response.data.data;
}

export async function register(details) {
  const response = await api.post('/auth/register', details);
  return response.data.data;
}

export async function logout() {
  logoutInProgress = true;
  try {
    await api.post('/auth/logout');
  } catch (error) {
    logoutInProgress = false;
    throw error;
  }
}

export async function getCurrentUser({ signal } = {}) {
  const response = await api.get('/auth/me', { signal });
  return response.data.data;
}

export async function getPendingRegistrations() {
  const response = await api.get('/auth/registrations');
  return response.data.data;
}

export async function changePassword(details) {
  const response = await api.post('/auth/change-password', details);
  return response.data.data;
}

export async function approveRegistration(userId) {
  const response = await api.patch(`/auth/registrations/${userId}/approve`);
  return response.data.data.user;
}

export async function listResidents(params) {
  const response = await api.get('/residents', { params });
  return response.data;
}

export async function createResident(details) {
  const response = await api.post('/residents', details);
  return response.data.data.resident;
}

export async function updateResident(residentId, details) {
  const response = await api.patch(`/residents/${residentId}`, details);
  return response.data.data.resident;
}

export async function updateResidentStatus(residentId, status) {
  const response = await api.patch(`/residents/${residentId}/status`, { status });
  return response.data.data.resident;
}

export async function getOwnResidentProfile() {
  const response = await api.get('/residents/me');
  return response.data.data.resident;
}

export async function updateOwnResidentProfile(details) {
  const response = await api.patch('/residents/me', details);
  return response.data.data.resident;
}

export async function listMeals(params) {
  const response = await api.get('/meals', { params });
  return response.data;
}

export async function createMeal(details) {
  const response = await api.post('/meals', details);
  return response.data.data.meal;
}

export async function updateMeal(mealId, details) {
  const response = await api.patch(`/meals/${mealId}`, details);
  return response.data.data.meal;
}

export async function listOwnAttendance(params) {
  const response = await api.get('/attendance/me', { params });
  return response.data;
}

export async function listAttendance(params) {
  const response = await api.get('/attendance', { params });
  return response.data;
}

export async function markAttendance(mealId) {
  const response = await api.post(`/attendance/meals/${mealId}`, {
    status: 'PRESENT',
  });
  return response.data.data.attendance;
}

export async function cancelAttendance(mealId) {
  const response = await api.delete(`/attendance/meals/${mealId}`);
  return response.data.data.attendance;
}

export async function correctAttendance(attendanceId, details) {
  const response = await api.patch(`/attendance/${attendanceId}`, details);
  return response.data.data.attendance;
}

export async function createLeave(details) {
  const response = await api.post('/leave', details);
  return response.data.data.leave;
}

export async function listOwnLeaves(params) {
  const response = await api.get('/leave/me', { params });
  return response.data;
}

export async function listLeaves(params) {
  const response = await api.get('/leave', { params });
  return response.data;
}

export async function cancelLeave(leaveId) {
  const response = await api.patch(`/leave/${leaveId}/cancel`);
  return response.data.data.leave;
}

export async function approveLeave(leaveId) {
  const response = await api.patch(`/leave/${leaveId}/approve`);
  return response.data.data.leave;
}

export async function rejectLeave(leaveId, reason) {
  const response = await api.patch(`/leave/${leaveId}/reject`, { reason });
  return response.data.data.leave;
}

export async function previewBills(details) {
  const response = await api.post('/payments/bills/preview', details);
  return response.data.data.preview;
}

export async function generateBills(details) {
  const response = await api.post('/payments/bills', details);
  return response.data.data.bills;
}

export async function listBills(params) {
  const response = await api.get('/payments/bills', { params });
  return response.data;
}

export async function listOwnBills(params) {
  const response = await api.get('/payments/bills/me', { params });
  return response.data;
}

export async function getOwnBalanceSummary() {
  const response = await api.get('/payments/bills/me/summary');
  return response.data.data.summary;
}

export async function recordPayment(details) {
  const response = await api.post('/payments', details);
  return response.data.data;
}

export async function listPayments(params) {
  const response = await api.get('/payments', { params });
  return response.data;
}

export async function listOwnPayments(params) {
  const response = await api.get('/payments/me', { params });
  return response.data;
}

export async function downloadPaymentReceipt(paymentId) {
  const response = await api.get(`/payments/${paymentId}/receipt`, { responseType: 'blob' });
  return response.data;
}

export async function listExpenseCategories() {
  const response = await api.get('/expenses/categories');
  return response.data.data.categories;
}

export async function createExpenseCategory(details) {
  const response = await api.post('/expenses/categories', details);
  return response.data.data.category;
}

export async function listExpenses(params) {
  const response = await api.get('/expenses', { params });
  return response.data;
}

export async function createExpense(details) {
  const response = await api.post('/expenses', details);
  return response.data.data.expense;
}

export async function updateExpense(expenseId, details) {
  const response = await api.patch(`/expenses/${expenseId}`, details);
  return response.data.data.expense;
}

export async function getExpense(expenseId) {
  const response = await api.get(`/expenses/${expenseId}`);
  return response.data.data;
}

export async function recordExpensePayment(expenseId, details) {
  const response = await api.post(`/expenses/${expenseId}/payments`, details);
  return response.data.data;
}

export async function getMonthlyExpenseReport(periodMonth) {
  const response = await api.get('/expenses/reports/monthly', {
    params: { periodMonth },
  });
  return response.data.data.report;
}

export async function getAdminDashboard(params) {
  const response = await api.get('/dashboard', { params });
  return response.data.data;
}

export async function downloadDashboardReport(reportType, format, params) {
  const response = await api.get(`/dashboard/reports/${reportType}`, {
    params: { ...params, format },
    responseType: 'blob',
  });
  return response.data;
}

export async function uploadExpenseReceipt(expenseId, file) {
  const formData = new FormData();
  formData.append('receipt', file);
  const response = await api.post(`/expenses/${expenseId}/receipt`, formData);
  return response.data.data.expense;
}

export async function downloadExpenseReceipt(expenseId) {
  const response = await api.get(`/expenses/${expenseId}/receipt`, {
    responseType: 'blob',
  });
  return response.data;
}

export async function createComplaint(details) {
  const formData = new FormData();
  formData.append('category', details.category);
  formData.append('description', details.description);
  details.images.forEach((image) => formData.append('images', image));
  const response = await api.post('/complaints', formData);
  return response.data.data.complaint;
}

export async function listOwnComplaints(params) {
  const response = await api.get('/complaints/me', { params });
  return response.data;
}

export async function listComplaints(params) {
  const response = await api.get('/complaints', { params });
  return response.data;
}

export async function getComplaint(complaintId) {
  const response = await api.get(`/complaints/${complaintId}`);
  return response.data.data.complaint;
}

export async function updateComplaint(complaintId, details) {
  const response = await api.patch(`/complaints/${complaintId}`, details);
  return response.data.data.complaint;
}

export async function submitComplaintFeedback(complaintId, details) {
  const response = await api.post(`/complaints/${complaintId}/feedback`, details);
  return response.data.data.complaint;
}

export async function downloadComplaintImage(complaintId, imageId) {
  const response = await api.get(
    `/complaints/${complaintId}/images/${imageId}`,
    { responseType: 'blob' },
  );
  return response.data;
}

export async function getGuestMealConfig() {
  const response = await api.get('/guest-meals/config');
  return response.data.data.config;
}

export async function updateGuestMealConfig(details) {
  const response = await api.put('/guest-meals/config', details);
  return response.data.data.config;
}

export async function createGuestMeal(details) {
  const response = await api.post('/guest-meals', details);
  return response.data.data.guestMeal;
}

export async function listOwnGuestMeals(params) {
  const response = await api.get('/guest-meals/me', { params });
  return response.data;
}

export async function listGuestMeals(params) {
  const response = await api.get('/guest-meals', { params });
  return response.data;
}

export async function cancelGuestMeal(guestMealId) {
  const response = await api.patch(`/guest-meals/${guestMealId}/cancel`);
  return response.data.data.guestMeal;
}

export async function approveGuestMeal(guestMealId) {
  const response = await api.patch(`/guest-meals/${guestMealId}/approve`);
  return response.data.data.guestMeal;
}

export async function rejectGuestMeal(guestMealId, reason) {
  const response = await api.patch(`/guest-meals/${guestMealId}/reject`, {
    reason,
  });
  return response.data.data.guestMeal;
}

export async function getDailyGuestMealCounts(params) {
  const response = await api.get('/guest-meals/daily-counts', { params });
  return response.data.data;
}

export async function getGuestMealReport(params) {
  const response = await api.get('/guest-meals/reports', { params });
  return response.data.data.report;
}

export async function createFoodPoll(details) {
  const response = await api.post('/voting/polls', details);
  return response.data.data.poll;
}

export async function listFoodPolls(params) {
  const response = await api.get('/voting/polls', { params });
  return response.data;
}

export async function updateFoodPoll(pollId, details) {
  const response = await api.patch(`/voting/polls/${pollId}`, details);
  return response.data.data.poll;
}

export async function publishFoodPollResults(pollId) {
  const response = await api.patch(`/voting/polls/${pollId}/publish-results`);
  return response.data.data.poll;
}

export async function castFoodVote(pollId, optionId) {
  const response = await api.post(`/voting/polls/${pollId}/vote`, { optionId });
  return response.data.data.poll;
}

export async function submitFoodFeedback(details) {
  const response = await api.post('/voting/feedback', details);
  return response.data.data.feedback;
}

export async function listOwnFoodFeedback(params) {
  const response = await api.get('/voting/feedback/me', { params });
  return response.data;
}

export async function listFoodFeedback(params) {
  const response = await api.get('/voting/feedback', { params });
  return response.data;
}

export async function publishAnnouncement(details) {
  const response = await api.post('/notifications/announcements', details);
  return response.data.data;
}

export async function listAnnouncements(params) {
  const response = await api.get('/notifications/announcements', { params });
  return response.data;
}

export async function notifyPaymentDues(details) {
  const response = await api.post('/notifications/payment-dues', details);
  return response.data.data;
}

export async function listOwnNotifications(params) {
  const response = await api.get('/notifications/me', { params });
  return response.data;
}

export async function listAdminNotifications(params) {
  const response = await api.get('/notifications', { params });
  return response.data;
}

export async function markNotificationAsRead(notificationId) {
  const response = await api.patch(`/notifications/${notificationId}/read`);
  return response.data.data.notification;
}

export async function markAllNotificationsAsRead() {
  const response = await api.patch('/notifications/me/read-all');
  return response.data.data;
}

export async function requestPasswordReset(email) {
  const response = await api.post('/auth/forgot-password', { email });
  return response.data.data;
}

export async function resetPassword(details) {
  const response = await api.post('/auth/reset-password', details);
  return response.data;
}
