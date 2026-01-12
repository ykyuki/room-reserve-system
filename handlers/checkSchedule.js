export default function registerCheckScheduleHandlers(app, pool) {
  app.action('check_schedule', async ({ body, ack, client, logger }) => {
    await ack();
    const userId = body.user.id;

    try {
      // 今日以降の全予約を取得
      const result = await pool.query(
        'SELECT purpose, date, start_time, end_time, user_id FROM reservations WHERE date >= CURRENT_DATE ORDER BY date ASC, start_time ASC'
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
              "text": `*${dateStr} ${startTime} ～ ${endTime}*\n目的: ${res.purpose} (<@${res.user_id}>)`
            }
          });
          blocks.push({ "type": "divider" });
        });
      }

      await client.views.open({
        trigger_id: body.trigger_id,
        view: {
          type: 'modal',
          title: { "type": "plain_text", "text": "利用状況確認" },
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
                "text": "利用状況の取得中にエラーが発生しました。"
              }
            }
          ]
        }
      });
    }
  });
}
