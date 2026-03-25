/**
 * worker.js — Cloudflare Worker for ahas.pages.dev / s.ahaspremakumara.workers.dev
 *
 * Routes:
 *   GET /proxy?center=...&exam=...&cutOutMark=0
 *        → fetches http://dekma.api.dekma.edu.lk server-side (no mixed-content rules)
 *          and returns the JSON with CORS headers.
 *
 *   GET /*  → serves the index.html single-page app.
 */

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <!-- Upgrade all HTTP sub-requests to HTTPS to avoid mixed-content blocks -->
  <meta http-equiv="Content-Security-Policy" content="upgrade-insecure-requests">
  <title>Applied Maths Analytics Pro</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&display=swap');

    * { box-sizing: border-box; margin: 0; padding: 0; }
    html { scroll-behavior: smooth; }
    body {
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      background:
        radial-gradient(circle at 15% 20%, rgba(126, 87, 255, 0.14), transparent 30%),
        radial-gradient(circle at 85% 15%, rgba(0, 217, 255, 0.11), transparent 28%),
        radial-gradient(circle at 55% 85%, rgba(255, 255, 255, 0.04), transparent 35%),
        #030303;
      color: #fff;
      min-height: 100vh;
      overflow: hidden;
    }

    :root {
      --glass-bg: rgba(255,255,255,0.06);
      --glass-bg-2: rgba(255,255,255,0.09);
      --glass-border: rgba(255,255,255,0.10);
      --glass-border-2: rgba(255,255,255,0.18);
      --muted: rgba(255,255,255,0.64);
      --muted-2: rgba(255,255,255,0.38);
      --accent: #8b5cf6;
      --accent-2: #22d3ee;
      --green: #34d399;
      --red: #f87171;
      --yellow: #fbbf24;
      --radius: 26px;
      --radius-sm: 18px;
      --blur: blur(40px) saturate(180%);
      --shadow:
        0 10px 40px rgba(0,0,0,0.35),
        0 0 0 1px rgba(255,255,255,0.04) inset,
        0 1px 0 rgba(255,255,255,0.05) inset;
    }

    #app {
      display: grid;
      grid-template-columns: 290px 1fr;
      height: 100vh;
      position: relative;
      z-index: 1;
    }

    .glass {
      background: linear-gradient(180deg, rgba(255,255,255,0.08), rgba(255,255,255,0.04));
      backdrop-filter: var(--blur);
      -webkit-backdrop-filter: var(--blur);
      border: 1px solid var(--glass-border);
      border-radius: var(--radius);
      box-shadow: var(--shadow);
    }

    .glass-soft {
      background: rgba(255,255,255,0.05);
      backdrop-filter: var(--blur);
      -webkit-backdrop-filter: var(--blur);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: var(--radius-sm);
      box-shadow: var(--shadow);
    }

    .hover-lift {
      transition: transform .35s cubic-bezier(.16,1,.3,1), border-color .35s, background .35s, box-shadow .35s;
    }

    .hover-lift:hover {
      transform: translateY(-3px) scale(1.01);
      border-color: var(--glass-border-2);
      background: var(--glass-bg-2);
      box-shadow:
        0 18px 55px rgba(0,0,0,0.40),
        0 0 0 1px rgba(255,255,255,0.05) inset,
        0 0 30px rgba(139,92,246,0.10);
    }

    aside {
      padding: 18px;
      border-right: 1px solid rgba(255,255,255,0.08);
      background: rgba(7,7,9,0.65);
      backdrop-filter: blur(26px);
      overflow-y: auto;
    }

    .brand {
      padding: 18px;
      margin-bottom: 16px;
    }

    .brand h1 {
      font-size: 1.28rem;
      font-weight: 900;
      letter-spacing: -0.04em;
      background: linear-gradient(90deg, #fff, #b9b9ff, #8be9fd);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .brand p {
      margin-top: 6px;
      font-size: .75rem;
      color: var(--muted-2);
      letter-spacing: .12em;
      text-transform: uppercase;
    }

    .nav-title {
      font-size: .70rem;
      color: var(--muted-2);
      text-transform: uppercase;
      letter-spacing: .14em;
      margin: 18px 10px 8px;
      font-weight: 700;
    }

    .nav-item {
      padding: 12px 14px;
      border-radius: 14px;
      margin-bottom: 6px;
      color: var(--muted);
      cursor: pointer;
      transition: .25s ease;
      border: 1px solid transparent;
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: .92rem;
      font-weight: 600;
    }

    .nav-item:hover,
    .nav-item.active {
      background: rgba(255,255,255,0.07);
      color: #fff;
      border-color: rgba(255,255,255,0.08);
    }

    .side-stat {
      padding: 14px 16px;
      margin-top: 14px;
    }

    .side-stat-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 7px 0;
      color: var(--muted);
      font-size: .86rem;
    }

    .side-stat-row strong {
      color: #fff;
      font-size: 1rem;
    }

    main {
      overflow-y: auto;
      height: 100vh;
    }

    .container {
      max-width: 1380px;
      margin: 0 auto;
      padding: 22px 24px 80px;
    }

    .sticky-top {
      position: sticky;
      top: 0;
      z-index: 30;
      padding: 10px 0 18px;
      background: linear-gradient(180deg, rgba(3,3,3,.92), rgba(3,3,3,.55), transparent);
      backdrop-filter: blur(10px);
    }

    .search-wrap {
      position: relative;
      max-width: 760px;
      margin: 0 auto;
    }

    .search-input {
      width: 100%;
      padding: 17px 20px 17px 52px;
      border-radius: 22px;
      border: 1px solid rgba(255,255,255,0.10);
      background: rgba(255,255,255,0.06);
      color: #fff;
      font-size: 1rem;
      outline: none;
      backdrop-filter: var(--blur);
      -webkit-backdrop-filter: var(--blur);
      box-shadow: var(--shadow);
    }

    .search-input:focus {
      border-color: rgba(139,92,246,0.45);
      box-shadow:
        0 0 0 4px rgba(139,92,246,0.10),
        0 14px 40px rgba(0,0,0,.35);
    }

    .search-icon {
      position: absolute;
      left: 18px;
      top: 50%;
      transform: translateY(-50%);
      opacity: .55;
      font-size: 1.1rem;
    }

    .search-results {
      position: absolute;
      top: calc(100% + 8px);
      left: 0;
      right: 0;
      max-height: 420px;
      overflow-y: auto;
      display: none;
      z-index: 40;
      padding: 8px;
    }

    .search-results.show { display: block; }

    .search-item {
      padding: 13px 15px;
      border-radius: 16px;
      margin-bottom: 6px;
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: center;
      transition: .22s ease;
    }

    .search-item:hover { background: rgba(255,255,255,0.08); }
    .search-meta { text-align: right; color: var(--muted-2); font-size: .75rem; }
    .search-name { font-weight: 700; }
    .search-id { font-size: .76rem; color: var(--muted-2); margin-top: 2px; }

    .page { display: none; animation: fadeUp .45s ease; }
    .page.active { display: block; }

    @keyframes fadeUp {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }

    .hero {
      text-align: center;
      padding: 46px 18px 26px;
      position: relative;
      overflow: hidden;
    }

    .hero::before {
      content: '';
      position: absolute;
      inset: auto 10% 10% 10%;
      height: 160px;
      background: radial-gradient(circle, rgba(139,92,246,.16), transparent 65%);
      filter: blur(30px);
      z-index: 0;
    }

    .hero-content {
      position: relative;
      z-index: 1;
    }

    .hero-kicker {
      display: inline-block;
      padding: 8px 14px;
      border-radius: 999px;
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.08);
      color: var(--muted);
      font-size: .76rem;
      letter-spacing: .14em;
      text-transform: uppercase;
      font-weight: 700;
      margin-bottom: 18px;
    }

    .hero h2 {
      font-size: 3.25rem;
      line-height: .96;
      letter-spacing: -0.07em;
      font-weight: 900;
      background: linear-gradient(90deg, #fff 0%, #ddd6fe 35%, #a5f3fc 70%, #fff 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .hero p {
      color: var(--muted);
      margin: 16px auto 24px;
      max-width: 720px;
      font-size: 1rem;
      line-height: 1.75;
    }

    .hero-made {
      font-size: .9rem;
      color: #e9d5ff;
      margin-bottom: 14px;
      font-weight: 700;
      letter-spacing: .04em;
    }

    .love-banner {
      display: inline-block;
      padding: 15px 24px;
      border-radius: 18px;
      border: 1px solid rgba(255,255,255,0.12);
      background: linear-gradient(180deg, rgba(139,92,246,0.18), rgba(255,255,255,0.04));
      color: #f5e8ff;
      font-size: .92rem;
      box-shadow:
        0 10px 30px rgba(139,92,246,0.15),
        inset 0 1px 0 rgba(255,255,255,0.08);
      animation: glowPulse 3s ease-in-out infinite;
    }

    @keyframes glowPulse {
      0%,100% { box-shadow: 0 10px 30px rgba(139,92,246,0.15), inset 0 1px 0 rgba(255,255,255,0.08); }
      50% { box-shadow: 0 12px 40px rgba(139,92,246,0.30), inset 0 1px 0 rgba(255,255,255,0.12); }
    }

    .grid-4, .grid-3, .grid-2 {
      display: grid;
      gap: 18px;
      margin-top: 20px;
    }

    .grid-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    .grid-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }

    .card {
      padding: 22px;
    }

    .stat-card .icon {
      font-size: 1.55rem;
      margin-bottom: 10px;
      opacity: .95;
    }

    .stat-card .value {
      font-size: 2rem;
      font-weight: 900;
      letter-spacing: -0.05em;
    }

    .stat-card .label {
      font-size: .76rem;
      color: var(--muted-2);
      text-transform: uppercase;
      letter-spacing: .12em;
      margin-top: 4px;
      font-weight: 700;
    }

    .stat-card .sub {
      margin-top: 8px;
      color: var(--muted);
      font-size: .8rem;
    }

    .chart-card {
      padding: 24px;
    }

    .chart-title {
      font-size: 1.05rem;
      font-weight: 800;
      margin-bottom: 4px;
    }

    .chart-sub {
      font-size: .8rem;
      color: var(--muted-2);
      margin-bottom: 16px;
    }

    .chart-wrap {
      position: relative;
      width: 100%;
      height: 320px;
    }

    .student-header {
      padding: 26px;
      display: flex;
      gap: 20px;
      align-items: center;
      margin-bottom: 18px;
    }

    .avatar {
      width: 84px;
      height: 84px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 2rem;
      font-weight: 900;
      background: linear-gradient(135deg, var(--accent), var(--accent-2));
      box-shadow: 0 12px 35px rgba(139,92,246,0.28);
      border: 1px solid rgba(255,255,255,0.18);
      flex-shrink: 0;
    }

    .student-name {
      font-size: 2rem;
      font-weight: 900;
      letter-spacing: -0.05em;
    }

    .student-id {
      font-size: .84rem;
      color: var(--muted-2);
      margin-top: 2px;
    }

    .badge-row {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
      margin-top: 10px;
    }

    .badge {
      padding: 6px 12px;
      border-radius: 999px;
      font-size: .72rem;
      font-weight: 700;
      letter-spacing: .08em;
      text-transform: uppercase;
      border: 1px solid rgba(255,255,255,0.10);
    }

    .badge.purple { background: rgba(139,92,246,0.16); color: #ddd6fe; }
    .badge.cyan { background: rgba(34,211,238,0.14); color: #a5f3fc; }
    .badge.green { background: rgba(52,211,153,0.14); color: #a7f3d0; }
    .badge.yellow { background: rgba(251,191,36,0.14); color: #fde68a; }
    .badge.red { background: rgba(248,113,113,0.14); color: #fecaca; }

    .back-btn {
      margin-bottom: 14px;
      padding: 10px 16px;
      background: rgba(255,255,255,0.06);
      border: 1px solid rgba(255,255,255,0.10);
      color: #fff;
      border-radius: 14px;
      cursor: pointer;
      font-weight: 700;
    }

    table {
      width: 100%;
      border-collapse: collapse;
    }

    th, td {
      text-align: left;
      padding: 12px 14px;
      border-bottom: 1px solid rgba(255,255,255,0.06);
      font-size: .86rem;
    }

    th {
      color: var(--muted-2);
      font-size: .72rem;
      text-transform: uppercase;
      letter-spacing: .10em;
    }

    tr:hover td { background: rgba(255,255,255,0.03); }

    .table-wrap {
      overflow: auto;
      max-height: 520px;
    }

    .filters {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
      margin: 16px 0 18px;
    }

    select {
      padding: 11px 14px;
      border-radius: 14px;
      border: 1px solid rgba(255,255,255,0.10);
      background: rgba(255,255,255,0.06);
      color: #fff;
      min-width: 170px;
      outline: none;
    }

    select option {
      background: #111;
      color: #fff;
    }

    .loader {
      position: fixed;
      inset: 0;
      z-index: 9999;
      background:
        radial-gradient(circle at center, rgba(139,92,246,0.12), transparent 35%),
        rgba(0,0,0,0.93);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      transition: opacity .45s ease;
    }

    .loader.hidden {
      opacity: 0;
      pointer-events: none;
    }

    .spinner {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      border: 3px solid rgba(255,255,255,0.10);
      border-top-color: var(--accent);
      animation: spin .85s linear infinite;
    }

    @keyframes spin { to { transform: rotate(360deg); } }

    .loader-title {
      margin-top: 18px;
      font-size: 1.05rem;
      font-weight: 900;
      letter-spacing: -.02em;
    }

    .loader-sub {
      margin-top: 8px;
      color: var(--muted);
      font-size: .84rem;
      text-align: center;
      max-width: 540px;
      line-height: 1.6;
      padding: 0 16px;
    }

    .progress {
      width: 280px;
      height: 4px;
      border-radius: 999px;
      background: rgba(255,255,255,0.08);
      overflow: hidden;
      margin-top: 16px;
    }

    .progress-bar {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, var(--accent), var(--accent-2));
      transition: width .2s ease;
    }

    .debug-box {
      margin-top: 16px;
      width: min(780px, 92vw);
      max-height: 220px;
      overflow: auto;
      padding: 14px;
      font-size: .76rem;
      color: #d1d5db;
      line-height: 1.55;
      display: block; /* always visible so you can see which strategy works/fails */
    }

    .debug-box.show { display: block; }

    .mini-note {
      color: var(--muted-2);
      font-size: .78rem;
      margin-top: 8px;
    }

    .rank-list-item {
      display: flex;
      gap: 14px;
      align-items: center;
      padding: 12px 14px;
      border-radius: 16px;
      transition: .2s ease;
      cursor: pointer;
    }

    .rank-list-item:hover { background: rgba(255,255,255,0.05); }

    .rank-num {
      width: 34px;
      text-align: center;
      font-weight: 900;
      color: var(--muted);
    }

    .rank-main {
      flex: 1;
    }

    .rank-name {
      font-weight: 800;
      font-size: .92rem;
    }

    .rank-sub {
      font-size: .74rem;
      color: var(--muted-2);
      margin-top: 2px;
    }

    .rank-score {
      font-size: 1.08rem;
      font-weight: 900;
    }

    .muted { color: var(--muted); }
    .muted-2 { color: var(--muted-2); }
    .green { color: var(--green); }
    .red { color: var(--red); }
    .yellow { color: var(--yellow); }

    @media (max-width: 1180px) {
      .grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }

    @media (max-width: 920px) {
      #app { grid-template-columns: 1fr; }
      aside { display: none; }
      .container { padding: 18px 14px 80px; }
      .grid-2, .grid-3, .grid-4 { grid-template-columns: 1fr; }
      .hero h2 { font-size: 2.35rem; }
      .student-header { flex-direction: column; align-items: flex-start; }
    }
  </style>
</head>
<body>

<div class="loader" id="loader">
  <div class="spinner"></div>
  <div class="loader-title" id="loaderTitle">Launching analytics core…</div>
  <div class="loader-sub" id="loaderSub">
    Fetching 2026 and 2027 Applied Maths records and building your student intelligence index.
  </div>
  <div class="progress"><div class="progress-bar" id="progressBar"></div></div>
  <div class="glass-soft debug-box" id="debugBox"></div>
</div>

<div id="app">
  <aside>
    <div class="brand glass">
      <h1>Applied Maths Pro</h1>
      <p>Liquid Glass Analytics</p>
    </div>

    <div class="nav-title">Navigation</div>
    <div class="nav-item active" data-page="home" onclick="goPage('home')">🏠 Overview</div>
    <div class="nav-item" data-page="exams" onclick="goPage('exams')">📝 Exam Browser</div>
    <div class="nav-item" data-page="leaderboard" onclick="goPage('leaderboard')">🏆 Leaderboard</div>
    <div class="nav-item" data-page="compare" onclick="goPage('compare')">⚖️ Compare</div>

    <div class="nav-title">Districts</div>
    <div class="nav-item" onclick="goPage('exams'); setDistrict('Galle')">📍 Galle</div>
    <div class="nav-item" onclick="goPage('exams'); setDistrict('Matara')">📍 Matara</div>
    <div class="nav-item" onclick="goPage('exams'); setDistrict('Hambantota')">📍 Hambantota</div>

    <div class="side-stat glass">
      <div class="nav-title" style="margin:0 0 10px 0">Database Status</div>
      <div class="side-stat-row"><span>Students</span><strong id="sbStudents">0</strong></div>
      <div class="side-stat-row"><span>Records</span><strong id="sbRecords">0</strong></div>
      <div class="side-stat-row"><span>Exams</span><strong id="sbExams">0</strong></div>
      <div class="side-stat-row"><span>Strategy</span><strong id="sbStrategy">—</strong></div>
    </div>
  </aside>

  <main>
    <div class="container">
      <div class="sticky-top">
        <div class="search-wrap">
          <div class="search-icon">🔍</div>
          <input
            id="searchInput"
            class="search-input"
            placeholder="Search by student name or student ID..."
            oninput="handleSearch(this.value)"
            onfocus="handleSearch(this.value)"
          />
          <div id="searchResults" class="search-results glass"></div>
        </div>
      </div>

      <section id="page-home" class="page active">
        <div class="hero">
          <div class="hero-content">
            <div class="hero-kicker">Applied Maths Intelligence</div>
            <h2>Beautiful Results.<br>Precision Analytics.</h2>
            <p>
              A futuristic liquid-glass dashboard for 2026 and 2027 Applied Maths exam performance,
              crafted for elegant exploration, deep student insights, and silky-smooth analytics.
            </p>
            <div class="hero-made">Made by Ahas</div>
            <div class="love-banner">I love you Bae Suzy … Thanks, enjoy your marks ………!!!</div>
          </div>
        </div>

        <div class="grid-4" id="homeStats"></div>

        <div class="grid-2">
          <div class="glass card chart-card">
            <div class="chart-title">District Performance</div>
            <div class="chart-sub">Average marks by district</div>
            <div class="chart-wrap"><canvas id="chartDistrict"></canvas></div>
          </div>
          <div class="glass card chart-card">
            <div class="chart-title">Overall Mark Distribution</div>
            <div class="chart-sub">Histogram across all loaded records</div>
            <div class="chart-wrap"><canvas id="chartHistogram"></canvas></div>
          </div>
        </div>

        <div class="grid-2">
          <div class="glass card chart-card">
            <div class="chart-title">Gender Analytics</div>
            <div class="chart-sub">Average marks by gender</div>
            <div class="chart-wrap"><canvas id="chartGender"></canvas></div>
          </div>
          <div class="glass card">
            <div class="chart-title">Top Performers</div>
            <div class="chart-sub">Highest recorded scores</div>
            <div id="homeTopList"></div>
          </div>
        </div>
      </section>

      <section id="page-student" class="page">
        <button class="back-btn" onclick="goPage('home')">← Back to Dashboard</button>
        <div id="studentPageContent"></div>
      </section>

      <section id="page-exams" class="page">
        <h2 style="font-size:1.6rem;font-weight:900;letter-spacing:-.04em;">Exam Browser</h2>
        <div class="filters">
          <select id="filterDistrict" onchange="renderExamBrowser()"><option value="">All Districts</option></select>
          <select id="filterYear" onchange="renderExamBrowser()"><option value="">All Years</option></select>
          <select id="filterExam" onchange="renderExamBrowser()"><option value="">All Exams</option></select>
        </div>
        <div id="examPageContent"></div>
      </section>

      <section id="page-leaderboard" class="page">
        <h2 style="font-size:1.6rem;font-weight:900;letter-spacing:-.04em;">Leaderboard</h2>
        <div class="filters">
          <select id="lbDistrict" onchange="renderLeaderboard()"><option value="">All Districts</option></select>
          <select id="lbExam" onchange="renderLeaderboard()"><option value="">Best Personal Bests</option></select>
        </div>
        <div id="leaderboardContent" class="glass card"></div>
      </section>

      <section id="page-compare" class="page">
        <h2 style="font-size:1.6rem;font-weight:900;letter-spacing:-.04em;">Compare Students</h2>
        <div class="grid-2">
          <div style="position:relative">
            <input class="search-input" id="compareInput1" placeholder="Student 1..." oninput="handleCompareSearch(1, this.value)">
            <div class="search-results glass" id="compareResults1"></div>
          </div>
          <div style="position:relative">
            <input class="search-input" id="compareInput2" placeholder="Student 2..." oninput="handleCompareSearch(2, this.value)">
            <div class="search-results glass" id="compareResults2"></div>
          </div>
        </div>
        <div id="compareContent" style="margin-top:20px;"></div>
      </section>
    </div>
  </main>
</div>

<script>
  const DB = {
    records: [],
    students: new Map(),
    exams: new Set(),
    districts: new Set(),
    years: new Set(),
    strategy: 'unknown'
  };

  const CHARTS = {};
  const DISTRICTS = ['Galle', 'Matara', 'Hambantota'];
  const YEARS = [2026, 2027];
  const MAX_EXAM_NUMBER = 40;
  let compareSlots = [null, null];

  function logDebug(msg) {
    const box = document.getElementById('debugBox');
    box.classList.add('show');
    const line = document.createElement('div');
    line.textContent = \`[\${new Date().toLocaleTimeString()}] \${msg}\`;
    box.appendChild(line);
    box.scrollTop = box.scrollHeight;
  }

  function esc(str) {
    const div = document.createElement('div');
    div.textContent = String(str ?? '');
    return div.innerHTML;
  }

  function parseExamCode(exam) {
    const m = String(exam).match(/^T-(\\d{4})-(\\d{3})$/);
    if (!m) return { year: 0, num: 0, sortKey: 0 };
    const year = parseInt(m[1], 10);
    const num = parseInt(m[2], 10);
    return { year, num, sortKey: year * 1000 + num };
  }

  function sortExamAsc(a, b) {
    return parseExamCode(a.exam).sortKey - parseExamCode(b.exam).sortKey;
  }

  function average(arr) {
    return arr.length ? arr.reduce((a,b)=>a+b,0) / arr.length : 0;
  }

  function median(arr) {
    if (!arr.length) return 0;
    const sorted = [...arr].sort((a,b)=>a-b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function stdDev(arr) {
    if (arr.length < 2) return 0;
    const mean = average(arr);
    const variance = average(arr.map(v => (v - mean) ** 2));
    return Math.sqrt(variance);
  }

  function linearRegressionWeighted(values) {
    const n = values.length;
    if (n < 3) return null;

    let sumW = 0, sumWX = 0, sumWY = 0, sumWXX = 0, sumWXY = 0;
    for (let i = 0; i < n; i++) {
      const w = i + 1;
      sumW += w;
      sumWX += w * i;
      sumWY += w * values[i];
      sumWXX += w * i * i;
      sumWXY += w * i * values[i];
    }

    const denom = sumW * sumWXX - sumWX * sumWX;
    if (!denom) return null;

    const slope = (sumW * sumWXY - sumWX * sumWY) / denom;
    const intercept = (sumWY - slope * sumWX) / sumW;
    const nextValue = Math.max(0, Math.min(100, slope * n + intercept));

    const mean = average(values);
    let ssTot = 0, ssRes = 0;
    for (let i = 0; i < n; i++) {
      const pred = slope * i + intercept;
      ssTot += (values[i] - mean) ** 2;
      ssRes += (values[i] - pred) ** 2;
    }
    const r2 = ssTot === 0 ? 0 : Math.max(0, 1 - ssRes / ssTot);
    return { slope, intercept, nextValue, r2 };
  }

  function gradeFromMark(mark) {
    if (mark >= 75) return 'A';
    if (mark >= 65) return 'B';
    if (mark >= 55) return 'C';
    if (mark >= 40) return 'S';
    return 'F';
  }

  function consistencyScore(arr) {
    if (!arr.length) return 0;
    const avg = average(arr);
    if (!avg) return 0;
    const cv = (stdDev(arr) / avg) * 100;
    return Math.max(0, Math.min(100, 100 - cv));
  }

  function passStreak(marks) {
    let streak = 0;
    let type = null;
    for (let i = marks.length - 1; i >= 0; i--) {
      const pass = marks[i] >= 40;
      if (type === null) type = pass ? 'pass' : 'fail';
      if ((type === 'pass' && pass) || (type === 'fail' && !pass)) streak++;
      else break;
    }
    return { streak, type: type || 'pass' };
  }

  function detectTrajectory(marks) {
    if (marks.length < 3) return 'Emerging';
    const changes = [];
    for (let i = 1; i < marks.length; i++) changes.push(marks[i] - marks[i - 1]);
    const avgDelta = average(changes);
    const sd = stdDev(marks);

    if (avgDelta > 3 && sd < 18) return 'Improving';
    if (avgDelta < -3 && sd < 18) return 'Declining';
    if (sd > 15) return 'Fluctuating';
    return 'Stable';
  }

  function normalizeRecord(item, district, exam, year) {
    let name = '';
    let id = '';
    let marks = 0;
    let gender = 'Unknown';

    for (const k of Object.keys(item)) {
      const lk = k.toLowerCase();
      if (!name && lk.includes('name') && typeof item[k] === 'string') name = item[k].trim();
      if (!id && (lk.includes('studentid') || lk === 'id' || lk.includes('index'))) id = String(item[k]).trim();
      if ((lk === 'marks' || lk === 'mark' || lk.includes('score')) && item[k] !== null && item[k] !== undefined) {
        marks = parseFloat(item[k]) || 0;
      }
      if ((lk.includes('gender') || lk === 'sex') && item[k]) gender = String(item[k]);
    }

    if (!name && !id) return null;
    if (!id) id = \`\${name.replace(/\\s+/g, '_')}_\${district}\`;
    return { name, id, marks, gender, district, exam, year, raw: item };
  }

  /**
   * fetchExamData — calls our own Cloudflare Pages Function at /proxy
   *
   * The function (functions/proxy.js) runs on Cloudflare's edge servers,
   * fetches the HTTP API there (no mixed-content rules apply server-side),
   * and returns JSON with CORS headers. Zero third-party proxies needed.
   */
  async function fetchExamData(district, exam) {
    const url = \`/proxy?center=\${encodeURIComponent(district)}&exam=\${encodeURIComponent(exam)}&cutOutMark=0\`;
    try {
      const res = await fetch(url);
      if (!res.ok) { logDebug(\`/proxy HTTP \${res.status} — \${district} \${exam}\`); return null; }
      const text = await res.text();
      if (!text || !text.trim()) return null;
      let data;
      try { data = JSON.parse(text); } catch { logDebug(\`/proxy bad JSON — \${district} \${exam}\`); return null; }
      if (Array.isArray(data)) { DB.strategy = 'cf-pages-function'; return data; }
      if (data && typeof data === 'object') {
        const arr = data.data ?? data.results ?? data.students ?? data.Items ?? data.list ?? data.records ?? null;
        if (Array.isArray(arr)) { DB.strategy = 'cf-pages-function'; return arr; }
      }
      logDebug(\`/proxy — unexpected shape: \${JSON.stringify(data).slice(0, 120)}\`);
    } catch (err) {
      logDebug(\`/proxy error — \${err.message}\`);
    }
    return null;
  }

  async function loadAllData() {
    const loaderTitle = document.getElementById('loaderTitle');
    const loaderSub = document.getElementById('loaderSub');
    const progressBar = document.getElementById('progressBar');

    loaderTitle.textContent = 'Loading 2026 & 2027 exam intelligence…';
    logDebug('Fast scan started for 2026 and 2027 only.');

    const tasks = [];
    for (const year of YEARS) {
      for (let i = 1; i <= MAX_EXAM_NUMBER; i++) {
        const exam = \`T-\${year}-\${String(i).padStart(3, '0')}\`;
        for (const district of DISTRICTS) {
          tasks.push({ district, year, exam });
        }
      }
    }

    let done = 0;
    let successExams = 0;
    const BATCH = 10; // our own Cloudflare proxy handles concurrency fine

    for (let i = 0; i < tasks.length; i += BATCH) {
      const batch = tasks.slice(i, i + BATCH);

      await Promise.all(batch.map(async (task) => {
        const arr = await fetchExamData(task.district, task.exam);
        if (arr && arr.length) {
          successExams++;
          DB.exams.add(task.exam);
          DB.districts.add(task.district);
          DB.years.add(task.year);

          for (const item of arr) {
            const rec = normalizeRecord(item, task.district, task.exam, task.year);
            if (!rec) continue;

            DB.records.push(rec);
            if (!DB.students.has(rec.id)) {
              DB.students.set(rec.id, {
                id: rec.id,
                name: rec.name,
                gender: rec.gender,
                records: [],
                districts: new Set()
              });
            }

            const st = DB.students.get(rec.id);
            st.records.push(rec);
            st.districts.add(rec.district);
            if (!st.name && rec.name) st.name = rec.name;
            if ((!st.gender || st.gender === 'Unknown') && rec.gender) st.gender = rec.gender;
          }
        }

        done++;
        const pct = Math.round((done / tasks.length) * 100);
        progressBar.style.width = \`\${pct}%\`;
        loaderSub.textContent = \`Checked \${done}/\${tasks.length} combinations • Valid exams: \${successExams} • Records: \${DB.records.length}\`;
      }));
    }

    logDebug(\`Finished scan. Records=\${DB.records.length}, Students=\${DB.students.size}, Exams=\${DB.exams.size}, Strategy=\${DB.strategy}\`);

    document.getElementById('sbStudents').textContent = DB.students.size;
    document.getElementById('sbRecords').textContent = DB.records.length;
    document.getElementById('sbExams').textContent = DB.exams.size;
    document.getElementById('sbStrategy').textContent = DB.strategy || 'none';

    document.getElementById('loaderTitle').textContent = DB.records.length
      ? 'Analytics ready'
      : 'No data loaded';

    document.getElementById('loaderSub').textContent = DB.records.length
      ? \`Loaded \${DB.records.length} records for \${DB.students.size} students.\`
      : 'Could not load API data through current browser-safe fetch methods.';

    setTimeout(() => {
      document.getElementById('loader').classList.add('hidden');
      initUI();
    }, 450);
  }

  function goPage(page) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const pageEl = document.getElementById(\`page-\${page}\`);
    if (pageEl) pageEl.classList.add('active');

    document.querySelectorAll('.nav-item[data-page]').forEach(n => n.classList.remove('active'));
    const active = document.querySelector(\`.nav-item[data-page="\${page}"]\`);
    if (active) active.classList.add('active');

    if (page === 'exams') renderExamBrowser();
    if (page === 'leaderboard') renderLeaderboard();

    document.querySelector('main').scrollTo({ top: 0, behavior: 'smooth' });
  }

  function initUI() {
    populateFilters();
    renderHome();
  }

  function populateFilters() {
    const districts = [...DB.districts].sort();
    const years = [...DB.years].sort((a,b)=>a-b);
    const exams = [...DB.exams].sort((a,b)=>parseExamCode(a).sortKey - parseExamCode(b).sortKey);

    const fd = document.getElementById('filterDistrict');
    const fy = document.getElementById('filterYear');
    const fe = document.getElementById('filterExam');
    const ld = document.getElementById('lbDistrict');
    const le = document.getElementById('lbExam');

    districts.forEach(d => {
      fd.innerHTML += \`<option value="\${esc(d)}">\${esc(d)}</option>\`;
      ld.innerHTML += \`<option value="\${esc(d)}">\${esc(d)}</option>\`;
    });

    years.forEach(y => {
      fy.innerHTML += \`<option value="\${y}">\${y}</option>\`;
    });

    exams.forEach(ex => {
      fe.innerHTML += \`<option value="\${esc(ex)}">\${esc(ex)}</option>\`;
      le.innerHTML += \`<option value="\${esc(ex)}">\${esc(ex)}</option>\`;
    });
  }

  function renderHome() {
    const marks = DB.records.map(r => r.marks);
    const total = DB.records.length;
    const avg = average(marks);
    const pass = marks.filter(m => m >= 40).length;
    const passRate = total ? (pass / total) * 100 : 0;
    const highest = total ? Math.max(...marks) : 0;

    document.getElementById('homeStats').innerHTML = \`
      <div class="glass card stat-card hover-lift">
        <div class="icon">👥</div>
        <div class="value">\${DB.students.size}</div>
        <div class="label">Students Indexed</div>
      </div>
      <div class="glass card stat-card hover-lift">
        <div class="icon">📝</div>
        <div class="value">\${DB.exams.size}</div>
        <div class="label">Valid Exams Found</div>
      </div>
      <div class="glass card stat-card hover-lift">
        <div class="icon">📈</div>
        <div class="value">\${avg.toFixed(1)}</div>
        <div class="label">Average Marks</div>
      </div>
      <div class="glass card stat-card hover-lift">
        <div class="icon">✅</div>
        <div class="value">\${passRate.toFixed(1)}%</div>
        <div class="label">Overall Pass Rate</div>
      </div>
      <div class="glass card stat-card hover-lift">
        <div class="icon">🏆</div>
        <div class="value">\${highest}</div>
        <div class="label">Highest Score</div>
      </div>
      <div class="glass card stat-card hover-lift">
        <div class="icon">🌍</div>
        <div class="value">\${DB.districts.size}</div>
        <div class="label">Districts Loaded</div>
      </div>
      <div class="glass card stat-card hover-lift">
        <div class="icon">📚</div>
        <div class="value">\${DB.records.length}</div>
        <div class="label">Result Records</div>
      </div>
      <div class="glass card stat-card hover-lift">
        <div class="icon">📅</div>
        <div class="value">2026–2027</div>
        <div class="label">Active Years</div>
      </div>
    \`;

    const byDistrict = {};
    [...DB.districts].forEach(d => byDistrict[d] = []);
    DB.records.forEach(r => {
      if (!byDistrict[r.district]) byDistrict[r.district] = [];
      byDistrict[r.district].push(r.marks);
    });

    drawChart('chartDistrict', 'bar', {
      labels: Object.keys(byDistrict),
      datasets: [{
        label: 'Average',
        data: Object.keys(byDistrict).map(d => average(byDistrict[d]).toFixed(1)),
        backgroundColor: ['rgba(139,92,246,0.70)','rgba(34,211,238,0.70)','rgba(251,191,36,0.70)'],
        borderRadius: 10
      }]
    });

    const bins = Array(10).fill(0);
    marks.forEach(m => bins[Math.min(Math.floor(m / 10), 9)]++);
    drawChart('chartHistogram', 'bar', {
      labels: ['0-9','10-19','20-29','30-39','40-49','50-59','60-69','70-79','80-89','90-100'],
      datasets: [{
        label: 'Students',
        data: bins,
        backgroundColor: bins.map((_, i) => i < 4 ? 'rgba(248,113,113,0.55)' : 'rgba(52,211,153,0.55)'),
        borderRadius: 8
      }]
    });

    const genderGroups = {};
    DB.records.forEach(r => {
      const g = r.gender || 'Unknown';
      if (!genderGroups[g]) genderGroups[g] = [];
      genderGroups[g].push(r.marks);
    });

    drawChart('chartGender', 'bar', {
      labels: Object.keys(genderGroups),
      datasets: [{
        label: 'Average Marks',
        data: Object.keys(genderGroups).map(g => average(genderGroups[g]).toFixed(1)),
        backgroundColor: ['rgba(139,92,246,0.72)', 'rgba(34,211,238,0.72)', 'rgba(236,72,153,0.72)', 'rgba(255,255,255,0.25)'],
        borderRadius: 10
      }]
    });

    const top = [...DB.records].sort((a,b)=>b.marks-a.marks).slice(0, 12);
    document.getElementById('homeTopList').innerHTML = top.map((r, i) => \`
      <div class="rank-list-item" onclick="openStudent('\${esc(r.id)}')">
        <div class="rank-num">\${i + 1}</div>
        <div class="rank-main">
          <div class="rank-name">\${esc(r.name)}</div>
          <div class="rank-sub">\${esc(r.exam)} • \${esc(r.district)}</div>
        </div>
        <div class="rank-score green">\${r.marks}</div>
      </div>
    \`).join('') || '<div class="muted">No data found.</div>';
  }

  function handleSearch(query) {
    const box = document.getElementById('searchResults');
    if (!query || !query.trim()) {
      box.classList.remove('show');
      return;
    }

    const q = query.toLowerCase().trim();
    const results = [];
    DB.students.forEach(s => {
      if ((s.name || '').toLowerCase().includes(q) || (s.id || '').toLowerCase().includes(q)) {
        results.push(s);
      }
    });

    box.innerHTML = results.slice(0, 20).map(s => \`
      <div class="search-item" onclick="openStudent('\${esc(s.id)}')">
        <div>
          <div class="search-name">\${esc(s.name)}</div>
          <div class="search-id">\${esc(s.id)}</div>
        </div>
        <div class="search-meta">
          <div>\${s.records.length} exam(s)</div>
          <div>\${[...s.districts].join(', ')}</div>
        </div>
      </div>
    \`).join('') || \`<div class="search-item"><div>No student found</div></div>\`;

    box.classList.add('show');
  }

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-wrap')) {
      document.getElementById('searchResults').classList.remove('show');
    }
    if (!e.target.closest('#compareInput1') && !e.target.closest('#compareResults1')) {
      document.getElementById('compareResults1').classList.remove('show');
    }
    if (!e.target.closest('#compareInput2') && !e.target.closest('#compareResults2')) {
      document.getElementById('compareResults2').classList.remove('show');
    }
  });

  function openStudent(id) {
    const student = DB.students.get(id);
    if (!student) return;

    const records = [...student.records].sort(sortExamAsc);
    const marks = records.map(r => r.marks);
    const avg = average(marks);
    const med = median(marks);
    const sd = stdDev(marks);
    const best = Math.max(...marks);
    const worst = Math.min(...marks);
    const latest = records[records.length - 1];
    const passed = marks.filter(m => m >= 40).length;
    const failed = marks.length - passed;
    const passRate = records.length ? (passed / records.length) * 100 : 0;
    const range = best - worst;
    const consistency = consistencyScore(marks);
    const trajectory = detectTrajectory(marks);
    const pred = linearRegressionWeighted(marks);
    const latestGrade = gradeFromMark(latest.marks);
    const streakInfo = passStreak(marks);
    const momentum = marks.length >= 3 ? average(marks.slice(-3)) - avg : 0;

    const rankRows = records.map(rec => {
      const sameExamSameDistrict = DB.records.filter(r => r.exam === rec.exam && r.district === rec.district).sort((a,b)=>b.marks-a.marks);
      const rank = sameExamSameDistrict.findIndex(r => r.id === rec.id) + 1;
      const percentile = sameExamSameDistrict.length ? ((sameExamSameDistrict.length - rank) / sameExamSameDistrict.length) * 100 : 0;

      const allExam = DB.records.filter(r => r.exam === rec.exam).sort((a,b)=>b.marks-a.marks);
      const overallRank = allExam.findIndex(r => r.id === rec.id) + 1;

      const districtAverage = average(sameExamSameDistrict.map(x => x.marks));
      const districtMedian = median(sameExamSameDistrict.map(x => x.marks));

      return {
        exam: rec.exam,
        marks: rec.marks,
        district: rec.district,
        rank,
        total: sameExamSameDistrict.length,
        percentile,
        overallRank,
        overallTotal: allExam.length,
        districtAverage,
        districtMedian
      };
    });

    const bestRank = rankRows.length ? Math.min(...rankRows.map(r => r.rank)) : 0;
    const worstRank = rankRows.length ? Math.max(...rankRows.map(r => r.rank)) : 0;
    const avgRank = rankRows.length ? average(rankRows.map(r => r.rank)) : 0;
    const latestPercentile = rankRows.length ? rankRows[rankRows.length - 1].percentile : 0;

    const latestGenderGroup = DB.records.filter(r => r.exam === latest.exam && r.gender === student.gender);
    const latestGenderAvg = average(latestGenderGroup.map(r => r.marks));
    const zLatest = (() => {
      const grp = DB.records.filter(r => r.exam === latest.exam);
      const mean = average(grp.map(g => g.marks));
      const sd2 = stdDev(grp.map(g => g.marks));
      return sd2 ? ((latest.marks - mean) / sd2) : 0;
    })();

    const currentGrade = gradeFromMark(latest.marks);
    const projectedGrade = pred ? gradeFromMark(pred.nextValue) : '—';

    document.getElementById('studentPageContent').innerHTML = \`
      <div class="glass student-header">
        <div class="avatar">\${esc((student.name || '?').charAt(0).toUpperCase())}</div>
        <div>
          <div class="student-name">\${esc(student.name)}</div>
          <div class="student-id">ID: \${esc(student.id)}</div>
          <div class="badge-row">
            <span class="badge purple">\${esc(student.gender || 'Unknown')}</span>
            <span class="badge cyan">\${records.length} Exams</span>
            <span class="badge green">Current Grade \${currentGrade}</span>
            <span class="badge yellow">\${trajectory}</span>
            \${[...student.districts].map(d => \`<span class="badge yellow">\${esc(d)}</span>\`).join('')}
          </div>
        </div>
      </div>

      <div class="grid-4">
        <div class="glass card stat-card hover-lift"><div class="icon">📊</div><div class="value">\${latest.marks}</div><div class="label">Latest Score</div><div class="sub">\${esc(latest.exam)} • \${esc(latest.district)}</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">🏷️</div><div class="value">\${currentGrade}</div><div class="label">Latest Grade</div><div class="sub">Projected: \${projectedGrade}</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">📈</div><div class="value">\${avg.toFixed(1)}</div><div class="label">Average Mark</div><div class="sub">Median \${med.toFixed(1)}</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">🏆</div><div class="value">\${best}</div><div class="label">Best Score</div><div class="sub">Lowest \${worst}</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">📏</div><div class="value">\${range}</div><div class="label">Score Range</div><div class="sub">Best − Lowest</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">🧪</div><div class="value">\${sd.toFixed(1)}</div><div class="label">Std Deviation</div><div class="sub">\${consistency.toFixed(0)}% consistency</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">✅</div><div class="value">\${passRate.toFixed(0)}%</div><div class="label">Pass Rate</div><div class="sub">\${passed} pass / \${failed} fail</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">🔥</div><div class="value">\${streakInfo.streak}</div><div class="label">\${streakInfo.type === 'pass' ? 'Pass Streak' : 'Fail Streak'}</div><div class="sub">\${streakInfo.type}</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">🎯</div><div class="value">\${latestPercentile.toFixed(1)}%</div><div class="label">Latest Percentile</div><div class="sub">District percentile</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">🏅</div><div class="value">\${bestRank || '—'}</div><div class="label">Best District Rank</div><div class="sub">Worst \${worstRank || '—'} • Avg \${avgRank.toFixed(1)}</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">⚖️</div><div class="value">\${zLatest.toFixed(2)}</div><div class="label">Latest Z-Score</div><div class="sub">Relative to all in same exam</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">👫</div><div class="value">\${latestGenderAvg.toFixed(1)}</div><div class="label">Gender Group Avg</div><div class="sub">Same exam, same gender</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">🚀</div><div class="value">\${momentum > 0 ? '+' : ''}\${momentum.toFixed(1)}</div><div class="label">Momentum</div><div class="sub">Last 3 exams vs overall avg</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">🔮</div><div class="value">\${pred ? pred.nextValue.toFixed(1) : '—'}</div><div class="label">Next Score Prediction</div><div class="sub">\${pred ? \`Confidence \${(pred.r2 * 100).toFixed(0)}%\` : 'Need 3+ data points'}</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">📉</div><div class="value">\${pred ? (pred.slope > 0 ? '+' : '') + pred.slope.toFixed(2) : '—'}</div><div class="label">Trend Slope</div><div class="sub">\${trajectory}</div></div>
        <div class="glass card stat-card hover-lift"><div class="icon">🏁</div><div class="value">\${projectedGrade}</div><div class="label">Projected Grade</div><div class="sub">Based on weighted trend</div></div>
      </div>

      <div class="grid-2">
        <div class="glass chart-card">
          <div class="chart-title">Score History Timeline</div>
          <div class="chart-sub">Chronological exam progression without year shuffling</div>
          <div class="chart-wrap"><canvas id="studentTimelineChart"></canvas></div>
        </div>
        <div class="glass chart-card">
          <div class="chart-title">Student vs Class Average</div>
          <div class="chart-sub">Compared to district average and district median</div>
          <div class="chart-wrap"><canvas id="studentComparisonChart"></canvas></div>
        </div>
      </div>

      <div class="grid-2">
        <div class="glass chart-card">
          <div class="chart-title">Rank & Percentile Trend</div>
          <div class="chart-sub">District rank and percentile across time</div>
          <div class="chart-wrap"><canvas id="studentRankChart"></canvas></div>
        </div>
        <div class="glass chart-card">
          <div class="chart-title">Score Volatility Distribution</div>
          <div class="chart-sub">Histogram of this student's exam scores</div>
          <div class="chart-wrap"><canvas id="studentDistChart"></canvas></div>
        </div>
      </div>

      <div class="glass card">
        <div class="chart-title">Detailed Exam Analytics</div>
        <div class="chart-sub">Per-exam breakdown with district and overall comparisons</div>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Exam</th>
                <th>Marks</th>
                <th>District Avg</th>
                <th>District Median</th>
                <th>District Rank</th>
                <th>Percentile</th>
                <th>Overall Rank</th>
              </tr>
            </thead>
            <tbody>
              \${rankRows.map(r => \`
                <tr>
                  <td>\${esc(r.exam)}</td>
                  <td><strong>\${r.marks}</strong></td>
                  <td>\${r.districtAverage.toFixed(1)}</td>
                  <td>\${r.districtMedian.toFixed(1)}</td>
                  <td>\${r.rank}/\${r.total}</td>
                  <td>\${r.percentile.toFixed(1)}%</td>
                  <td>\${r.overallRank}/\${r.overallTotal}</td>
                </tr>
              \`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    \`;

    setTimeout(() => {
      const labels = records.map(r => r.exam);
      drawChart('studentTimelineChart', 'line', {
        labels,
        datasets: [{
          label: 'Marks',
          data: marks,
          borderColor: 'rgba(139,92,246,1)',
          backgroundColor: 'rgba(139,92,246,0.10)',
          fill: true,
          tension: 0.35,
          pointRadius: 5,
          pointBackgroundColor: 'rgba(139,92,246,1)'
        }]
      });

      drawChart('studentComparisonChart', 'bar', {
        labels,
        datasets: [
          {
            label: 'Student',
            data: rankRows.map(r => r.marks),
            backgroundColor: 'rgba(34,211,238,0.70)',
            borderRadius: 8
          },
          {
            label: 'District Avg',
            data: rankRows.map(r => r.districtAverage),
            backgroundColor: 'rgba(255,255,255,0.18)',
            borderRadius: 8
          },
          {
            label: 'District Median',
            data: rankRows.map(r => r.districtMedian),
            backgroundColor: 'rgba(52,211,153,0.35)',
            borderRadius: 8
          }
        ]
      });

      drawChart('studentRankChart', 'line', {
        labels,
        datasets: [
          {
            label: 'District Rank',
            data: rankRows.map(r => r.rank),
            borderColor: 'rgba(251,191,36,1)',
            backgroundColor: 'rgba(251,191,36,0.08)',
            tension: 0.35,
            pointRadius: 4
          },
          {
            label: 'Percentile',
            data: rankRows.map(r => r.percentile),
            borderColor: 'rgba(52,211,153,1)',
            backgroundColor: 'rgba(52,211,153,0.08)',
            tension: 0.35,
            pointRadius: 4
          }
        ]
      });

      const bins = Array(10).fill(0);
      marks.forEach(m => bins[Math.min(Math.floor(m / 10), 9)]++);
      drawChart('studentDistChart', 'bar', {
        labels: ['0-9','10-19','20-29','30-39','40-49','50-59','60-69','70-79','80-89','90-100'],
        datasets: [{
          label: 'Frequency',
          data: bins,
          backgroundColor: bins.map((_, i) => i < 4 ? 'rgba(248,113,113,0.55)' : 'rgba(139,92,246,0.55)'),
          borderRadius: 8
        }]
      });
    }, 40);

    goPage('student');
  }

  function setDistrict(d) {
    document.getElementById('filterDistrict').value = d;
    renderExamBrowser();
  }

  function renderExamBrowser() {
    let rows = [...DB.records];
    const d = document.getElementById('filterDistrict').value;
    const y = document.getElementById('filterYear').value;
    const e = document.getElementById('filterExam').value;

    if (d) rows = rows.filter(r => r.district === d);
    if (y) rows = rows.filter(r => String(r.year) === String(y));
    if (e) rows = rows.filter(r => r.exam === e);

    rows.sort((a,b)=>b.marks-a.marks);

    const marks = rows.map(r=>r.marks);
    document.getElementById('examPageContent').innerHTML = \`
      <div class="grid-4">
        <div class="glass card stat-card"><div class="icon">👥</div><div class="value">\${rows.length}</div><div class="label">Rows</div></div>
        <div class="glass card stat-card"><div class="icon">📈</div><div class="value">\${average(marks).toFixed(1)}</div><div class="label">Average</div></div>
        <div class="glass card stat-card"><div class="icon">✅</div><div class="value">\${rows.length ? ((marks.filter(m=>m>=40).length / rows.length) * 100).toFixed(0) : 0}%</div><div class="label">Pass Rate</div></div>
        <div class="glass card stat-card"><div class="icon">🏆</div><div class="value">\${rows.length ? Math.max(...marks) : 0}</div><div class="label">Top Score</div></div>
      </div>

      <div class="glass card">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Name</th>
                <th>ID</th>
                <th>Marks</th>
                <th>District</th>
                <th>Exam</th>
                <th>Gender</th>
              </tr>
            </thead>
            <tbody>
              \${rows.slice(0, 300).map((r, i) => \`
                <tr onclick="openStudent('\${esc(r.id)}')" style="cursor:pointer">
                  <td>\${i + 1}</td>
                  <td><strong>\${esc(r.name)}</strong></td>
                  <td>\${esc(r.id)}</td>
                  <td class="\${r.marks >= 40 ? 'green' : 'red'}"><strong>\${r.marks}</strong></td>
                  <td>\${esc(r.district)}</td>
                  <td>\${esc(r.exam)}</td>
                  <td>\${esc(r.gender)}</td>
                </tr>
              \`).join('')}
            </tbody>
          </table>
        </div>
        \${rows.length > 300 ? \`<div class="mini-note">Showing top 300 rows of \${rows.length}</div>\` : ''}
      </div>
    \`;
  }

  function renderLeaderboard() {
    const district = document.getElementById('lbDistrict').value;
    const exam = document.getElementById('lbExam').value;

    let rows = [];
    if (exam) {
      rows = DB.records.filter(r => r.exam === exam && (!district || r.district === district));
    } else {
      const best = new Map();
      DB.records.forEach(r => {
        if (district && r.district !== district) return;
        if (!best.has(r.id) || best.get(r.id).marks < r.marks) best.set(r.id, r);
      });
      rows = [...best.values()];
    }

    rows.sort((a,b)=>b.marks-a.marks);

    document.getElementById('leaderboardContent').innerHTML = rows.slice(0, 100).map((r, i) => \`
      <div class="rank-list-item" onclick="openStudent('\${esc(r.id)}')">
        <div class="rank-num">\${i < 3 ? ['🥇','🥈','🥉'][i] : i + 1}</div>
        <div class="rank-main">
          <div class="rank-name">\${esc(r.name)}</div>
          <div class="rank-sub">\${esc(r.exam)} • \${esc(r.district)}</div>
        </div>
        <div class="rank-score \${r.marks >= 40 ? 'green' : 'red'}">\${r.marks}</div>
      </div>
    \`).join('') || \`<div class="muted">No results found.</div>\`;
  }

  function handleCompareSearch(slot, query) {
    const box = document.getElementById(\`compareResults\${slot}\`);
    if (!query || !query.trim()) {
      box.classList.remove('show');
      return;
    }

    const q = query.toLowerCase().trim();
    const res = [];
    DB.students.forEach(s => {
      if ((s.name || '').toLowerCase().includes(q) || (s.id || '').toLowerCase().includes(q)) res.push(s);
    });

    box.innerHTML = res.slice(0, 10).map(s => \`
      <div class="search-item" onclick="selectCompareStudent(\${slot}, '\${esc(s.id)}')">
        <div>
          <div class="search-name">\${esc(s.name)}</div>
          <div class="search-id">\${esc(s.id)}</div>
        </div>
        <div class="search-meta">\${s.records.length} exam(s)</div>
      </div>
    \`).join('') || \`<div class="search-item">No student found</div>\`;

    box.classList.add('show');
  }

  function selectCompareStudent(slot, id) {
    compareSlots[slot - 1] = DB.students.get(id);
    document.getElementById(\`compareInput\${slot}\`).value = DB.students.get(id)?.name || '';
    document.getElementById(\`compareResults\${slot}\`).classList.remove('show');
    if (compareSlots[0] && compareSlots[1]) renderComparison();
  }

  function renderComparison() {
    const a = compareSlots[0];
    const b = compareSlots[1];
    if (!a || !b) return;

    const aRecs = [...a.records].sort(sortExamAsc);
    const bRecs = [...b.records].sort(sortExamAsc);

    const commonExams = [...new Set(aRecs.map(r => r.exam))].filter(ex => bRecs.some(r => r.exam === ex))
      .sort((x,y)=>parseExamCode(x).sortKey - parseExamCode(y).sortKey);

    if (!commonExams.length) {
      document.getElementById('compareContent').innerHTML = \`<div class="glass card">No common exams found between these students.</div>\`;
      return;
    }

    const aMarks = commonExams.map(ex => aRecs.find(r => r.exam === ex)?.marks || 0);
    const bMarks = commonExams.map(ex => bRecs.find(r => r.exam === ex)?.marks || 0);

    document.getElementById('compareContent').innerHTML = \`
      <div class="grid-2">
        <div class="glass card stat-card">
          <div class="icon">👤</div>
          <div class="value" style="font-size:1.25rem">\${esc(a.name)}</div>
          <div class="label">Average \${average(aRecs.map(r=>r.marks)).toFixed(1)}</div>
        </div>
        <div class="glass card stat-card">
          <div class="icon">👤</div>
          <div class="value" style="font-size:1.25rem">\${esc(b.name)}</div>
          <div class="label">Average \${average(bRecs.map(r=>r.marks)).toFixed(1)}</div>
        </div>
      </div>

      <div class="glass chart-card">
        <div class="chart-title">Common Exam Comparison</div>
        <div class="chart-sub">\${commonExams.length} overlapping exam(s)</div>
        <div class="chart-wrap"><canvas id="compareChart"></canvas></div>
      </div>

      <div class="glass card" style="margin-top:18px">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Exam</th>
                <th>\${esc(a.name)}</th>
                <th>\${esc(b.name)}</th>
                <th>Difference</th>
                <th>Winner</th>
              </tr>
            </thead>
            <tbody>
              \${commonExams.map((ex, i) => {
                const diff = aMarks[i] - bMarks[i];
                const winner = diff > 0 ? a.name : diff < 0 ? b.name : 'Tie';
                return \`
                  <tr>
                    <td>\${esc(ex)}</td>
                    <td><strong>\${aMarks[i]}</strong></td>
                    <td><strong>\${bMarks[i]}</strong></td>
                    <td class="\${diff > 0 ? 'green' : diff < 0 ? 'red' : 'yellow'}">\${diff > 0 ? '+' : ''}\${diff}</td>
                    <td>\${esc(winner)}</td>
                  </tr>
                \`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    \`;

    setTimeout(() => {
      drawChart('compareChart', 'line', {
        labels: commonExams,
        datasets: [
          {
            label: a.name,
            data: aMarks,
            borderColor: 'rgba(139,92,246,1)',
            backgroundColor: 'rgba(139,92,246,0.08)',
            tension: 0.35,
            pointRadius: 5
          },
          {
            label: b.name,
            data: bMarks,
            borderColor: 'rgba(34,211,238,1)',
            backgroundColor: 'rgba(34,211,238,0.08)',
            tension: 0.35,
            pointRadius: 5
          }
        ]
      });
    }, 30);
  }

  function drawChart(id, type, data, extra = {}) {
    const canvas = document.getElementById(id);
    if (!canvas) return;
    if (CHARTS[id]) CHARTS[id].destroy();

    const radialTypes = ['pie', 'doughnut'];
    CHARTS[id] = new Chart(canvas, {
      type,
      data,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 900,
          easing: 'easeOutQuart'
        },
        plugins: {
          legend: {
            labels: {
              color: 'rgba(255,255,255,0.70)',
              font: { family: 'Inter', size: 11 }
            }
          },
          tooltip: {
            backgroundColor: 'rgba(15,15,18,0.94)',
            titleColor: '#fff',
            bodyColor: 'rgba(255,255,255,0.85)',
            borderColor: 'rgba(255,255,255,0.12)',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 12
          }
        },
        scales: radialTypes.includes(type) ? {} : {
          x: {
            ticks: { color: 'rgba(255,255,255,0.45)', font: { size: 10 } },
            grid: { color: 'rgba(255,255,255,0.04)' }
          },
          y: {
            ticks: { color: 'rgba(255,255,255,0.45)', font: { size: 10 } },
            grid: { color: 'rgba(255,255,255,0.04)' }
          }
        },
        ...extra
      }
    });
  }

  window.addEventListener('DOMContentLoaded', loadAllData);
</script>
</body>
</html>
`;

export default {
  async fetch(request) {
    const url = new URL(request.url);

    // ── CORS preflight ──────────────────────────────────────────────────────
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    // ── /proxy  ─────────────────────────────────────────────────────────────
    if (url.pathname === '/proxy') {
      const center  = url.searchParams.get('center')     ?? '';
      const exam    = url.searchParams.get('exam')       ?? '';
      const cutOut  = url.searchParams.get('cutOutMark') ?? '0';

      if (!center || !exam) {
        return json({ error: 'Missing center or exam param' }, 400);
      }

      const apiUrl =
        'http://dekma.api.dekma.edu.lk/api/Performance/GetExamResult' +
        '?center=' + encodeURIComponent(center) +
        '&exam='   + encodeURIComponent(exam) +
        '&cutOutMark=' + cutOut;

      try {
        const upstream = await fetch(apiUrl, {
          headers: { Accept: 'application/json' },
          cf: { cacheTtl: 300, cacheEverything: true },
        });
        const body = await upstream.text();
        return new Response(body, {
          status: upstream.status,
          headers: {
            'Content-Type': upstream.headers.get('Content-Type') || 'application/json',
            'Cache-Control': 'public, max-age=300',
            ...corsHeaders(),
          },
        });
      } catch (err) {
        return json({ error: err.message }, 502);
      }
    }

    // ── Everything else → serve the SPA ─────────────────────────────────────
    return new Response(HTML, {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
  },
};

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin':  '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders() },
  });
}
