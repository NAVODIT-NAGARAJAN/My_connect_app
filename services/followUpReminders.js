const FollowUp = require('../models/FollowUp');
const { emitAfterSave } = require('../utils/realtime');
const logger = require('../utils/logger');

// How far ahead of a follow-up's scheduled time its reminder is delivered.
const LEAD_TIME_MS = 15 * 60 * 1000;
const SWEEP_INTERVAL_MS = 60 * 1000;
const BATCH_SIZE = 100;

let timer = null;

// Claims due follow-ups one at a time, so two overlapping sweeps cannot both
// deliver the same reminder, and emits only after the claim is persisted.
async function deliverDueReminders(now = new Date()) {
    const dueBefore = new Date(now.getTime() + LEAD_TIME_MS);
    let delivered = 0;

    for (let scanned = 0; scanned < BATCH_SIZE; scanned += 1) {
        const followUp = await FollowUp.findOneAndUpdate(
            {
                status: 'scheduled',
                reminderSentAt: null,
                scheduledAt: { $lte: dueBefore }
            },
            { $set: { reminderSentAt: now } },
            { new: true }
        );
        if (!followUp) break;

        emitAfterSave('followup:reminder', followUp, {
            followUp,
            remindAt: followUp.scheduledAt
        });
        delivered += 1;
    }

    if (delivered) logger.info('Follow-up reminders delivered', { delivered });
    return delivered;
}

function start() {
    if (timer) return;
    const sweep = () => {
        deliverDueReminders().catch((error) => {
            logger.error('Follow-up reminder sweep failed', { message: error.message });
        });
    };
    timer = setInterval(sweep, SWEEP_INTERVAL_MS);
    timer.unref();
    sweep();
}

function stop() {
    if (timer) clearInterval(timer);
    timer = null;
}

module.exports = { start, stop, deliverDueReminders, LEAD_TIME_MS };
