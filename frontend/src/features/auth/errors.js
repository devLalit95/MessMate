export function getApiErrorMessage(error) {
  return (
    error.response?.data?.message ||
    'Unable to reach the service. Check your connection and try again.'
  );
}
