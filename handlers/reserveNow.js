export default function registerReserveNowHandlers(app, pool) {
  app.action('reserve_now', async ({ body, ack, client, logger }) => {
    await ack();
    const userId = body.user.id;

    try {
      // 現在の日本時間を基準にする (UTC+9)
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

      await client.views.open({
        trigger_id: body.trigger_id,
        view: {
          type: 'modal',
          title: {
            "type": "plain_text",
            "text": "即時予約完了",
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
                "text": `*即時予約が完了しました！*\n\n*日付:* ${date}\n*時間:* ${startTime} ～ ${endTime}\n*目的:* ${purpose}`
              }
            }
          ]
        }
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
}
