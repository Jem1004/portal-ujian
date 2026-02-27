/**
 * fast-check generators for ExamSession data.
 */
const fc = require('fast-check');

/** Generate a valid session name. */
const sessionName = () => fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0);

/** Generate a valid Moodle quiz URL. */
const moodleUrl = () => fc.webUrl();

/**
 * Generate a pair of (startTime, endTime) where start < end.
 * Times are within ±30 days from now.
 */
const sessionTimeRange = () =>
  fc.tuple(fc.integer({ min: -30, max: 30 }), fc.integer({ min: 1, max: 480 })).map(([dayOffset, durationMin]) => {
    const start = new Date(Date.now() + dayOffset * 86400000);
    const end = new Date(start.getTime() + durationMin * 60000);
    return { startTime: start, endTime: end };
  });

/**
 * Generate a complete valid ExamSession input object.
 */
const examSessionInput = () =>
  fc.record({
    name: sessionName(),
    moodleQuizUrl: fc.constant('https://moodle.example.com/mod/quiz/view.php?id=1'),
    startTime: fc.constant(new Date(Date.now() - 3600000)),
    endTime: fc.constant(new Date(Date.now() + 3600000)),
  });

module.exports = { sessionName, moodleUrl, sessionTimeRange, examSessionInput };
