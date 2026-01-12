import 'dotenv/config';
import { App } from '@slack/bolt';
import pkg from 'pg';
const { Pool } = pkg;

import registerReserveHandlers from './handlers/reserve.js';
import registerReserveNowHandlers from './handlers/reserveNow.js';
import registerCancelOrChangeHandlers from './handlers/cancelOrChange.js';
import registerCheckScheduleHandlers from './handlers/checkSchedule.js';

/**
 * This sample Slack application uses Socket Mode.
 * For the companion getting started setup guide, see:
 * https://docs.slack.dev/tools/bolt-js/getting-started/
 */

// PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('localhost') ? false : { rejectUnauthorized: false }
});

// Initializes your app with your bot token and app token
const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  socketMode: true,
  appToken: process.env.SLACK_APP_TOKEN
});

// Register handlers
registerReserveHandlers(app, pool);
registerReserveNowHandlers(app, pool);
registerCancelOrChangeHandlers(app, pool);
registerCheckScheduleHandlers(app, pool);

/*
app.client.chat.postMessage({
  channel: 'C0A4FGF6XSQ',
  text: "局室スタジオの予約はこちらからどうぞ",
  blocks: [
    {
      "type": "section",
      "text": {
        "type": "plain_text",
        "text": ":christmas_tree: 局室スタジオの予約はこちらからどうぞ",
        "emoji": true
      }
    },
    {
      "type": "actions",
      "elements": [
        {
          "type": "button",
          "text": {
            "type": "plain_text",
            "text": "予約する"
          },
          "style": "primary",
          "action_id": "reserve"
        },
        {
          "type": "button",
          "text": {
            "type": "plain_text",
            "text": "今から使う(即時予約)"
          },
          "action_id": "reserve_now"
        },
        {
          "type": "button",
          "text": {
            "type": "plain_text",
            "text": "予約の取り消し・変更"
          },
          "action_id": "cancel_or_change"
        },
        {
          "type": "button",
          "text": {
            "type": "plain_text",
            "text": "利用状況確認"
          },
          "action_id": "check_schedule"
        }
      ]
    }
  ]
})
 */

(async () => {
  // Start your app
  await app.start(process.env.PORT || 3000);

  app.logger.info('⚡️ Bolt app is running!');
})();
