import { createApp } from './server.js';

const port = Number(process.env.PORT ?? 3000);
createApp().listen(port, () => console.log(`속뜰사주 서버 시작: http://localhost:${port}`));
