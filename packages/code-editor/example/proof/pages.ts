/** Pages that behave, for the parts of the proof that need one. */

/** A small sun. */
export const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><circle cx="60" cy="60" r="50" fill="#f5a800"/></svg>')}`;

export const USED_PAGE = `<!doctype html>
<html lang="en">
  <head>
    <title>My pets</title>
    <style>
      body { background: #123a63; color: white; font-family: sans-serif; padding: 24px; }
      @media print { .screen { display: none; } }
    </style>
  </head>
  <body>
    <h1>My pets</h1>
    <img src="${PICTURE}" alt="A sun">
    <p id="line">I have a cat.</p>
    <p class="screen">Only on the screen.</p>
    <form action="thanks.html"><label>Your name <input id="name" name="name"></label> <button>Send</button></form>
    <button id="change">Change the words</button>
    <script>
      document.getElementById("change").addEventListener("click", () => {
        document.getElementById("line").textContent = "I have two cats.";
      });
    </script>
  </body>
</html>`;

export const LONG_PAGE = `<title>Long</title><style>body { background: #123a63; color: white; }</style><h1>First line</h1>${Array.from({ length: 90 }, (_, at) => `<p>Line ${at + 1} of the page.</p>`).join("")}<p>The very last line.</p>`;

export const STUCK_PAGE = `<h1>Stuck</h1><script>while (true) {}</script>`;
