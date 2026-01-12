import 'dotenv/config';
import { App } from '@slack/bolt';
import pkg from 'pg';
const { Pool } = pkg;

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

app.action('cancel_or_change', async ({ body, ack, client, logger }) => {
  await ack();
  const userId = body.user.id;

  try {
    const result = await pool.query(
      'SELECT id, purpose, date, start_time, end_time FROM reservations WHERE user_id = $1 AND date >= CURRENT_DATE ORDER BY date ASC, start_time ASC',
      [userId]
    );

    const reservations = result.rows;
    let blocks = [];

    if (reservations.length === 0) {
      blocks.push({
        "type": "section",
        "text": {
          "type": "mrkdwn",
          "text": "現在、予約はありません。"
        }
      });
    } else {
      reservations.forEach((res) => {
        // TIME型は 'HH:mm:ss' 形式で返ってくることがあるため整形
        const startTime = res.start_time.substring(0, 5);
        const endTime = res.end_time.substring(0, 5);
        const dateStr = new Date(res.date).toLocaleDateString('ja-JP');

        blocks.push({
          "type": "section",
          "text": {
            "type": "mrkdwn",
            "text": `*${dateStr} ${startTime} ～ ${endTime}*\n目的: ${res.purpose}`
          },
          "accessory": {
            "type": "button",
            "text": {
              "type": "plain_text",
              "text": "削除",
              "emoji": true
            },
            "style": "danger",
            "action_id": `delete_reservation_${res.id}`,
            "value": String(res.id),
            "confirm": {
              "title": {
                "type": "plain_text",
                "text": "削除の確認"
              },
              "text": {
                "type": "plain_text",
                "text": "この予約を削除してもよろしいですか？"
              },
              "confirm": {
                "type": "plain_text",
                "text": "削除する"
              },
              "deny": {
                "type": "plain_text",
                "text": "キャンセル"
              }
            }
          }
        });
        blocks.push({ "type": "divider" });
      });
    }

    await client.views.open({
      trigger_id: body.trigger_id,
      view: {
        type: 'modal',
        callback_id: 'view_reservations_modal',
        title: {
          "type": "plain_text",
          "text": "自分の予約一覧"
        },
        close: {
          "type": "plain_text",
          "text": "閉じる"
        },
        blocks: blocks
      }
    });
  } catch (error) {
    logger.error('Database error:', error);
    await client.chat.postMessage({
      channel: userId,
      text: '予約一覧の取得中にエラーが発生しました。'
    });
  }
});

// 予約削除の処理
app.action(/^delete_reservation_\d+$/, async ({ body, ack, client, logger }) => {
  await ack();
  const reservationId = body.actions[0].value;
  const userId = body.user.id;

  try {
    await pool.query('DELETE FROM reservations WHERE id = $1 AND user_id = $2', [reservationId, userId]);
    
    // モーダルを更新または閉じる（ここでは完了通知を送る）
    await client.chat.postMessage({
      channel: userId,
      text: '予約を削除しました。'
    });

    // モーダルを更新して最新の状態にする
    const result = await pool.query(
      'SELECT id, purpose, date, start_time, end_time FROM reservations WHERE user_id = $1 AND date >= CURRENT_DATE ORDER BY date ASC, start_time ASC',
      [userId]
    );
    
    let blocks = [];
    if (result.rows.length === 0) {
      blocks.push({
        "type": "section",
        "text": {
          "type": "mrkdwn",
          "text": "現在、予約はありません。"
        }
      });
    } else {
      result.rows.forEach((res) => {
        const startTime = res.start_time.substring(0, 5);
        const endTime = res.end_time.substring(0, 5);
        const dateStr = new Date(res.date).toLocaleDateString('ja-JP');
        blocks.push({
          "type": "section",
          "text": {
            "type": "mrkdwn",
            "text": `*${dateStr} ${startTime} ～ ${endTime}*\n目的: ${res.purpose}`
          },
          "accessory": {
            "type": "button",
            "text": {
              "type": "plain_text",
              "text": "削除",
              "emoji": true
            },
            "style": "danger",
            "action_id": `delete_reservation_${res.id}`,
            "value": String(res.id),
            "confirm": {
              "title": { "type": "plain_text", "text": "削除の確認" },
              "text": { "type": "plain_text", "text": "この予約を削除してもよろしいですか？" },
              "confirm": { "type": "plain_text", "text": "削除する" },
              "deny": { "type": "plain_text", "text": "キャンセル" }
            }
          }
        });
        blocks.push({ "type": "divider" });
      });
    }

    await client.views.update({
      view_id: body.view.id,
      view: {
        type: 'modal',
        callback_id: 'view_reservations_modal',
        title: { "type": "plain_text", "text": "自分の予約一覧" },
        close: { "type": "plain_text", "text": "閉じる" },
        blocks: blocks
      }
    });

  } catch (error) {
    logger.error('Database error:', error);
  }
});

app.action('button_click', async ({ body, ack, say }) => {
  // Acknowledge the action
  await ack();
  await say(`<@${body.user.id}> clicked the button`);
});

app.action('reserve_now', async ({ body, ack, client, logger }) => {
  await ack();
  const userId = body.user.id;

  try {
    // 現在の日本時間を基準にする (UTC+9)
    // サーバーの環境によって時刻がずれる可能性があるため、安定した方法で取得
    const now = new Date();
    // 日本時間に調整 (UTC+9)
    const jstOffset = 9 * 60 * 60 * 1000;
    const jstDate = new Date(now.getTime() + jstOffset);
    
    const date = jstDate.toISOString().split('T')[0];
    const startTime = `${String(jstDate.getUTCHours()).padStart(2, '0')}:${String(jstDate.getUTCMinutes()).padStart(2, '0')}`;
    
    // 1時間後の終了時間
    const endJstDate = new Date(jstDate.getTime() + 60 * 60 * 1000);
    const endTime = `${String(endJstDate.getUTCHours()).padStart(2, '0')}:${String(endJstDate.getUTCMinutes()).padStart(2, '0')}`;
    
    const purpose = '私用';

    // 重複チェック
    const checkOverlapQuery = `
      SELECT * FROM reservations 
      WHERE date = $1 
      AND NOT (end_time <= $2 OR start_time >= $3)
    `;
    const overlapResult = await pool.query(checkOverlapQuery, [date, startTime, endTime]);

    if (overlapResult.rows.length > 0) {
      const existing = overlapResult.rows[0];
      await client.views.open({
        trigger_id: body.trigger_id,
        view: {
          type: 'modal',
          title: {
            "type": "plain_text",
            "text": "即時予約エラー",
            "emoji": true
          },
          close: {
            "type": "plain_text",
            "text": "閉じる",
            "emoji": true
          },
          blocks: [
            {
              "type": "section",
              "text": {
                "type": "mrkdwn",
                "text": `すみません、即時予約に失敗しました。すでに予約が入っています。\n\n*重複した予約:*\n${existing.start_time.substring(0, 5)} ～ ${existing.end_time.substring(0, 5)} (${existing.purpose})`
              }
            }
          ]
        }
      });
      return;
    }

    // 予約実行
    await pool.query(
      'INSERT INTO reservations (user_id, purpose, date, start_time, end_time) VALUES ($1, $2, $3, $4, $5)',
      [userId, purpose, date, startTime, endTime]
    );

    await client.chat.postMessage({
      channel: userId,
      text: `即時予約が完了しました！\n日付: ${date}\n時間: ${startTime} ～ ${endTime}\n目的: ${purpose}`
    });

  } catch (error) {
    logger.error('Immediate reservation error:', error);
    await client.views.open({
      trigger_id: body.trigger_id,
      view: {
        type: 'modal',
        title: {
          "type": "plain_text",
          "text": "システムエラー",
          "emoji": true
        },
        close: {
          "type": "plain_text",
          "text": "閉じる",
          "emoji": true
        },
        blocks: [
          {
            "type": "section",
            "text": {
              "type": "mrkdwn",
              "text": "申し訳ありません、即時予約の処理中にエラーが発生しました。時間を置いて再度お試しいただくか、管理者にお問い合わせください。"
            }
          }
        ]
      }
    });
  }
});

app.action('reserve', async ({ body, ack, client }) => {
  // Acknowledge the action
  await ack();
  await client.views.open({
    trigger_id: body.trigger_id,
    view: {
      type: 'modal',
      callback_id: 'reserve_modal',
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
          "block_id": "purpose_block",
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
                "value": "収録"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "放送",
                  "emoji": true
                },
                "value": "放送"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "定放練",
                  "emoji": true
                },
                "value": "定放練"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "打ち合わせ",
                  "emoji": true
                },
                "value": "打ち合わせ"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "研修",
                  "emoji": true
                },
                "value": "研修"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "反省会",
                  "emoji": true
                },
                "value": "反省会"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "私用",
                  "emoji": true
                },
                "value": "私用"
              }
            ],
            "action_id": "purpose_select"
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
          "block_id": "date_block",
          "element": {
            "type": "datepicker",
            "placeholder": {
              "type": "plain_text",
              "text": "選択してください",
              "emoji": true
            },
            "action_id": "datepicker_action"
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
          "block_id": "period_block",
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
                "value": "1限"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "2限",
                  "emoji": true
                },
                "value": "2限"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "昼休み",
                  "emoji": true
                },
                "value": "昼休み"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "3限",
                  "emoji": true
                },
                "value": "3限"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "4限",
                  "emoji": true
                },
                "value": "4限"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "5限",
                  "emoji": true
                },
                "value": "5限"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "6限",
                  "emoji": true
                },
                "value": "6限"
              },
              {
                "text": {
                  "type": "plain_text",
                  "text": "7限",
                  "emoji": true
                },
                "value": "7限"
              }
            ],
            "action_id": "period_select"
          },
          "label": {
            "type": "plain_text",
            "text": "授業時間で指定する",
            "emoji": true
          },
          "optional": true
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
          "block_id": "time_block",
          "elements": [
            {
              "type": "timepicker",
              "placeholder": {
                "type": "plain_text",
                "text": "選択してください",
                "emoji": true
              },
              "action_id": "timepicker_action"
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
                  "value": "15分"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "30分",
                    "emoji": true
                  },
                  "value": "30分"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "1時間",
                    "emoji": true
                  },
                  "value": "1時間"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "1.5時間",
                    "emoji": true
                  },
                  "value": "1.5時間"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "2時間",
                    "emoji": true
                  },
                  "value": "2時間"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "3時間",
                    "emoji": true
                  },
                  "value": "3時間"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "4時間",
                    "emoji": true
                  },
                  "value": "4時間"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "5時間",
                    "emoji": true
                  },
                  "value": "5時間"
                },
                {
                  "text": {
                    "type": "plain_text",
                    "text": "6時間",
                    "emoji": true
                  },
                  "value": "6時間"
                }
              ],
              "initial_option": {
                "text": {
                  "type": "plain_text",
                  "text": "1時間"
                },
                "value": "1時間"
              },
              "action_id": "duration_select"
            }
          ]
        }
      ]
    }
  })
});

app.view('reserve_modal', async ({ ack, body, view, client, logger }) => {
  // 承認
  await ack();

  const user = body.user.id;
  const values = view.state.values;
  
  const purpose = values.purpose_block.purpose_select.selected_option?.value;
  const date = values.date_block.datepicker_action.selected_date;
  const period = values.period_block.period_select.selected_option?.value || null;
  const customStartTime = values.time_block.timepicker_action.selected_time || null;
  const durationText = values.time_block.duration_select.selected_option?.value || null;

  let startTime = null;
  let endTime = null;

  // 授業時間のマッピング
  const periodMap = {
    '1限': { start: '09:00', end: '10:30' },
    '2限': { start: '10:45', end: '12:15' },
    '昼休み': { start: '12:15', end: '13:15' },
    '3限': { start: '13:15', end: '14:45' },
    '4限': { start: '15:00', end: '16:30' },
    '5限': { start: '16:45', end: '18:15' },
    '6限': { start: '18:25', end: '19:55' },
    '7限': { start: '20:05', end: '21:35' }
  };

  if (period && periodMap[period]) {
    // 授業時間が優先
    startTime = periodMap[period].start;
    endTime = periodMap[period].end;
  } else if (customStartTime && durationText) {
    // 時間で指定する場合
    startTime = customStartTime;
    
    // 終了時間の計算
    const [hours, minutes] = customStartTime.split(':').map(Number);
    const startDate = new Date();
    startDate.setHours(hours, minutes, 0, 0);

    let durationMinutes = 60; // デフォルト1時間
    if (durationText.includes('分')) {
      durationMinutes = parseInt(durationText);
    } else if (durationText.includes('時間')) {
      durationMinutes = parseFloat(durationText) * 60;
    }

    const endDate = new Date(startDate.getTime() + durationMinutes * 60000);
    endTime = `${String(endDate.getHours()).padStart(2, '0')}:${String(endDate.getMinutes()).padStart(2, '0')}`;
  }

  // 入力チェック
  if (!startTime || !endTime) {
    await client.chat.postMessage({
      channel: user,
      text: '予約時間が正しく指定されていません。授業時間を選択するか、開始時間と所要時間の両方を入力してください。'
    });
    return;
  }

  try {
    // 重複チェック
    const checkOverlapQuery = `
      SELECT * FROM reservations 
      WHERE date = $1 
      AND NOT (end_time <= $2 OR start_time >= $3)
    `;
    const overlapResult = await pool.query(checkOverlapQuery, [date, startTime, endTime]);

    if (overlapResult.rows.length > 0) {
      // 重複がある場合
      const existing = overlapResult.rows[0];
      await client.chat.postMessage({
        channel: user,
        text: `すみません、その時間はすでに予約が入っています。\n重複した予約: ${existing.start_time} ～ ${existing.end_time} (${existing.purpose})`
      });
      return;
    }

    const result = await pool.query(
      'INSERT INTO reservations (user_id, purpose, date, start_time, end_time) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [user, purpose, date, startTime, endTime]
    );
    
    logger.info('Reservation saved:', result.rows[0]);

    // ユーザーに完了通知を送信（オプション）
    await client.chat.postMessage({
      channel: user,
      text: `予約が完了しました！\n日付: ${date}\n時間: ${startTime} ～ ${endTime}\n目的: ${purpose}`
    });
  } catch (error) {
    logger.error('Database error:', error);
    // エラー通知を送信
    await client.chat.postMessage({
      channel: user,
      text: '申し訳ありません、予約の保存中にエラーが発生しました。'
    });
  }
});

(async () => {
  // Start your app
  await app.start(process.env.PORT || 3000);

  app.logger.info('⚡️ Bolt app is running!');
})();
