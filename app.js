import { App } from '@slack/bolt';

/**
 * This sample Slack application uses Socket Mode.
 * For the companion getting started setup guide, see:
 * https://docs.slack.dev/tools/bolt-js/getting-started/
 */

// Initializes your app with your bot token and app token
const app = new App({
  token: process.env.SLACK_BOT_TOKEN,
  socketMode: true,
  appToken: process.env.SLACK_APP_TOKEN
});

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

// Listens to incoming messages that contain "hello"
app.message('hello', async ({ message, say }) => {
  // say() sends a message to the channel where the event was triggered
  await say({
    blocks: [
      {
        "type": "section",
        "text": {
          "type": "mrkdwn",
          "text": `Hey there <@${message.user}>!`
        },
        "accessory": {
          "type": "button",
          "text": {
            "type": "plain_text",
            "text": "Click Me"
          },
          "action_id": "button_click"
        }
      }
    ],
    text: `Hey there <@${message.user}>!`
  });
});

app.action('button_click', async ({ body, ack, say }) => {
  // Acknowledge the action
  await ack();
  await say(`<@${body.user.id}> clicked the button`);
});

app.action('reserve', async ({ body, ack, client }) => {
  // Acknowledge the action
  await ack();
  await client.views.open({
    trigger_id: body.trigger_id,
    view: {
      type: 'modal',
      callback_id: 'view_1',
      title: {
        "type": "plain_text",
        "text": "局室スタジオ予約",
        "emoji": true
      },
      submit: {
        "type": "plain_text",
        "text": "予約する",
        "emoji": true
      },
      close: {
        "type": "plain_text",
        "text": "キャンセル",
        "emoji": true
      },
      blocks: [
        {
          "type": "input",
          "element": {
            "type": "static_select",
            "placeholder": {
              "type": "plain_text",
              "text": "選択してください",
              "emoji": true
            },
            "options": [
              {
                "text": {
                  "type": "plain_text",
                  "text": "収録",
                  "emoji": true
                },
                "value": "value-0"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "放送",
                  "emoji": true
                },
                "value": "value-1"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "定放練",
                  "emoji": true
                },
                "value": "value-2"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "打ち合わせ",
                  "emoji": true
                },
                "value": "value-3"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "研修",
                  "emoji": true
                },
                "value": "value-4"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "反省会",
                  "emoji": true
                },
                "value": "value-5"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "私用",
                  "emoji": true
                },
                "value": "value-6"
              }
            ],
            "action_id": "static_select-action"
          },
          "label": {
            "type": "plain_text",
            "text": "使用目的",
            "emoji": true
          },
          "optional": false
        },
        {
          "type": "divider"
        },
        {
          "type": "input",
          "element": {
            "type": "datepicker",
            "placeholder": {
              "type": "plain_text",
              "text": "選択してください",
              "emoji": true
            },
            "action_id": "datepicker-action"
          },
          "label": {
            "type": "plain_text",
            "text": "日付",
            "emoji": true
          },
          "optional": false
        },
        {
          "type": "divider"
        },
        {
          "type": "section",
          "text": {
            "type": "mrkdwn",
            "text": "授業時間(n時間目)または時間の *どちらかを入力* してください。"
          }
        },
        {
          "type": "input",
          "element": {
            "type": "static_select",
            "placeholder": {
              "type": "plain_text",
              "text": "選択してください",
              "emoji": true
            },
            "options": [
              {
                "text": {
                  "type": "plain_text",
                  "text": "1限",
                  "emoji": true
                },
                "value": "value-0"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "2限",
                  "emoji": true
                },
                "value": "value-1"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "昼休み",
                  "emoji": true
                },
                "value": "value-2"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "3限",
                  "emoji": true
                },
                "value": "value-3"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "4限",
                  "emoji": true
                },
                "value": "value-4"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "5限",
                  "emoji": true
                },
                "value": "value-5"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "6限",
                  "emoji": true
                },
                "value": "value-6"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "7限",
                  "emoji": true
                },
                "value": "value-7"
              }
            ],
            "action_id": "static_select-action2"
          },
          "label": {
            "type": "plain_text",
            "text": "授業時間で指定する",
            "emoji": true
          },
          "optional": false
        },
        {
          "type": "section",
          "text": {
            "type": "mrkdwn",
            "text": "*時間で指定する* \n 何時から何時間使用するか選択してください"
          }
        },
        {
          "type": "actions",
          "elements": [
            {
              "type": "timepicker",
              "placeholder": {
                "type": "plain_text",
                "text": "選択してください",
                "emoji": true
              }
            },
            {
              "type": "static_select",
              "placeholder": {
                "type": "plain_text",
                "text": "選択してください",
                "emoji": true
              },
              "options": [
                {
                  "text": {
                    "type": "plain_text",
                    "text": "15分",
                    "emoji": true
                  },
                  "value": "value-0"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "30分",
                    "emoji": true
                  },
                  "value": "value-1"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "1時間",
                    "emoji": true
                  },
                  "value": "value-2"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "1.5時間",
                    "emoji": true
                  },
                  "value": "value-3"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "2時間",
                    "emoji": true
                  },
                  "value": "value-4"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "3時間",
                    "emoji": true
                  },
                  "value": "value-5"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "4時間",
                    "emoji": true
                  },
                  "value": "value-6"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "5時間",
                    "emoji": true
                  },
                  "value": "value-7"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "6時間",
                    "emoji": true
                  },
                  "value": "value-8"
                }
              ],
              "initial_option": {
                "text": {
                  "type": "plain_text",
                  "text": "1時間"
                },
                "value": "value-2"
              },
              "action_id": "static_select-action2"
            }
          ]
        }
      ]
    }
  })
});

(async () => {
  // Start your app
  await app.start(process.env.PORT || 3000);

  app.logger.info('⚡️ Bolt app is running!');
})();
