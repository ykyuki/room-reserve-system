export default function registerCancelOrChangeHandlers(app, pool) {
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

      await client.views.open({
        trigger_id: body.trigger_id,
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
                "text": "予約一覧の取得中にエラーが発生しました。"
              }
            }
          ]
        }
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
}
