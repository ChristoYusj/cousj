// B02b proof: a planted Semgrep finding (code built from a request and run). Throwaway branch, never lands.
const express = require('express');
const app = express();
app.get('/run', (req, res) => {
  res.send(String(eval('(' + req.query.code + ')')));
});
module.exports = app;
