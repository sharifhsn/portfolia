
    (function () {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      // 1. Menu toggle
      const menuBtn = document.getElementById('menuBtn');
      const menuDropdown = document.getElementById('menuDropdown');
      if (menuBtn && menuDropdown) {
        menuBtn.addEventListener('click', function () {
          const isOpen = menuDropdown.classList.toggle('open');
          menuBtn.setAttribute('aria-expanded', String(isOpen));
        });
        document.addEventListener('click', function (e) {
          if (!menuBtn.contains(e.target) && !menuDropdown.contains(e.target)) {
            menuDropdown.classList.remove('open');
            menuBtn.setAttribute('aria-expanded', 'false');
          }
        });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') {
            menuDropdown.classList.remove('open');
            menuBtn.setAttribute('aria-expanded', 'false');
          }
        });
      }

      // 2. Hero entrance & scroll reveals
      if (!reducedMotion) {
        document.documentElement.classList.add('js-ready');
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            const hero = document.querySelector('.hero');
            if (hero) hero.classList.add('is-loaded');
          });
        });

        const revealEls = document.querySelectorAll('[data-reveal]');
        if ('IntersectionObserver' in window) {
          const io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
              if (entry.isIntersecting) {
                entry.target.classList.add('in-view');
                io.unobserve(entry.target);
              }
            });
          }, { threshold: 0.14 });
          revealEls.forEach(function (el) { io.observe(el); });
        } else {
          revealEls.forEach(function (el) { el.classList.add('in-view'); });
        }
      }

      // 3. Hero Wireframe Terrain Mesh (#0)
      try {
        const canvas = document.getElementById('heroMesh');
        if (canvas && canvas.getContext) {
          const ctx = canvas.getContext('2d');
          let w = 0, h = 0, dpr = 1;

          function drawMesh() {
            const rect = canvas.getBoundingClientRect();
            w = rect.width;
            h = rect.height;
            dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, w, h);

            const cols = w < 700 ? 22 : 42;
            const rows = w < 700 ? 18 : 30;
            const pts = [];

            for (let r = 0; r <= rows; r++) {
              const rowPts = [];
              const v = r / rows;
              for (let c = 0; c <= cols; c++) {
                const u = c / cols;
                // Diagonal sweeping ridges, denser at lower-left, fading to right
                const x = (u * 1.18 - 0.09) * w;
                const ridge =
                  Math.sin(u * 5.2 + v * 3.4) * 42 +
                  Math.cos(u * 2.6 - v * 4.1) * 26 +
                  Math.sin((u + v) * 8.0) * 10;
                const compress = 0.65 + 0.55 * (1 - u * 0.45);
                const y = (v * 1.06 - 0.03) * h + ridge * compress * (0.35 + v * 0.65);
                rowPts.push({ x, y, u, v });
              }
              pts.push(rowPts);
            }

            // Draw longitudinal lines
            for (let r = 0; r <= rows; r++) {
              const isMajor = r % 5 === 0;
              ctx.beginPath();
              for (let c = 0; c <= cols; c++) {
                const p = pts[r][c];
                if (c === 0) ctx.moveTo(p.x, p.y);
                else ctx.lineTo(p.x, p.y);
              }
              const grad = ctx.createLinearGradient(0, 0, w, 0);
              const baseA = isMajor ? 0.20 : 0.13;
              grad.addColorStop(0, 'rgba(238, 233, 223, ' + baseA + ')');
              grad.addColorStop(0.65, 'rgba(238, 233, 223, ' + (baseA * 0.65) + ')');
              grad.addColorStop(1, 'rgba(238, 233, 223, ' + (baseA * 0.18) + ')');
              ctx.strokeStyle = grad;
              ctx.lineWidth = isMajor ? 1 : 0.7;
              ctx.stroke();
            }

            // Draw cross-diagonal lines
            for (let c = 0; c <= cols; c++) {
              const isMajor = c % 5 === 0;
              const fade = 1 - (c / cols) * 0.75;
              const alpha = (isMajor ? 0.20 : 0.13) * fade;
              ctx.beginPath();
              for (let r = 0; r <= rows; r++) {
                const p = pts[r][c];
                if (r === 0) ctx.moveTo(p.x, p.y);
                else ctx.lineTo(p.x, p.y);
              }
              ctx.strokeStyle = 'rgba(238, 233, 223, ' + alpha.toFixed(3) + ')';
              ctx.lineWidth = isMajor ? 0.9 : 0.6;
              ctx.stroke();
            }
          }

          drawMesh();
          if ('ResizeObserver' in window) {
            new ResizeObserver(drawMesh).observe(canvas);
          } else {
            window.addEventListener('resize', drawMesh);
          }

          // Scroll parallax: mesh at 1/5 scroll speed, Bomain lake painting at 1/10 (max 20px)
          if (!reducedMotion) {
            const bomainBg = document.getElementById('bomainBg');
            const bomainCard = bomainBg ? bomainBg.closest('.card-bomain') : null;
            let ticking = false;

            function onScroll() {
              if (ticking) return;
              ticking = true;
              requestAnimationFrame(function () {
                const sy = window.scrollY || window.pageYOffset;
                if (sy < 1400) {
                  canvas.style.transform = 'translate3d(0, ' + (-sy * 0.2).toFixed(1) + 'px, 0)';
                }
                if (bomainBg && bomainCard) {
                  const rect = bomainCard.getBoundingClientRect();
                  const vh = window.innerHeight;
                  if (rect.top < vh && rect.bottom > 0) {
                    const centerOffset = (rect.top + rect.height / 2) - vh / 2;
                    const drift = Math.max(-20, Math.min(20, -centerOffset * 0.1));
                    bomainBg.style.transform = 'translate3d(0, ' + drift.toFixed(1) + 'px, 0)';
                  }
                }
                ticking = false;
              });
            }

            window.addEventListener('scroll', onScroll, { passive: true });
          }
        }
      } catch (err) {
        // Non-fatal: page remains complete without canvas
      }
    })();
