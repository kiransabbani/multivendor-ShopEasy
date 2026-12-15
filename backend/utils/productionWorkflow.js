const isValidProductionTransition = (currentStatus, nextStatus) => (
  (nextStatus === 'started' && ['pending', 'accepted'].includes(currentStatus))
  || (nextStatus === 'completed' && currentStatus === 'started')
);

module.exports = { isValidProductionTransition };
