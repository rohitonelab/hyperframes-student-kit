const fs = require('fs');

const html = `
<!DOCTYPE html>
<html>
<head>
<style>
  body { margin: 0; background: #333; display: flex; justify-content: center; align-items: center; height: 100vh; }
  .container { position: relative; width: 1080px; height: 1920px; background: url('assets/clipB_frame1_cover.png'); zoom: 0.4; border: 2px solid red; }
  .table { position: absolute; left: 50%; top: 67.5%; transform: translate(-50%, -50%); width: 620px; opacity: 0.7; mix-blend-mode: difference; }
</style>
</head>
<body>
  <div class="container">
    <img src="assets/table_nobg.png" class="table">
  </div>
</body>
</html>
`;
fs.writeFileSync('test_alignment.html', html);
