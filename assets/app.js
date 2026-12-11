/* ==========================================================================
   Geschichte Q12 (gA) Gymnasium Bayern – Interaktive Lern-Engine
   Keine externen Bibliotheken, 100 % clientseitig & DSGVO-freundlich
   ========================================================================== */

(function () {
  "use strict";

  const STORAGE_KEY = "ge12_lernstand_v1";

  /* ------------------------------------------------------------------------
     Hilfsfunktionen: Normalisierung & localStorage
     ------------------------------------------------------------------------ */

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveModuleStatus(moduleId, status) {
    try {
      const data = loadProgress();
      data[moduleId] = { status: status, updatedAt: Date.now() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {
      /* Privater Modus ohne localStorage – still ignorieren */
    }
  }

  function normalizeText(str) {
    return (str || "")
      .trim()
      .replace(/[–—−]/g, "-")
      .replace(/[’`´]/g, "'")
      .replace(/\s+/g, " ")
      .toLowerCase();
  }

  function foldGerman(str) {
    return normalizeText(str)
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/ß/g, "ss");
  }

  /* ------------------------------------------------------------------------
     1. Grundwissen-Karten (Daten & Begriffe aufdecken + Filter)
     ------------------------------------------------------------------------ */

  function initTermCards() {
    const cards = document.querySelectorAll("[data-term-card]");
    if (!cards.length) return;

    function setCardState(card, revealed) {
      const backEl = card.querySelector(".term-card__back");
      card.classList.toggle("is-revealed", revealed);
      card.setAttribute("aria-expanded", String(revealed));
      if (backEl) {
        backEl.textContent = revealed
          ? card.dataset.answer || ""
          : "Klicken zum Aufdecken …";
      }
    }

    cards.forEach((card) => {
      setCardState(card, false);

      function toggle() {
        const isOpen = card.classList.contains("is-revealed");
        setCardState(card, !isOpen);
      }

      card.addEventListener("click", toggle);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggle();
        }
      });
    });

    document.querySelectorAll("[data-term-reveal-all]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const scope = btn.closest("section") || document;
        scope.querySelectorAll("[data-term-card]:not([hidden])").forEach((c) => setCardState(c, true));
      });
    });

    document.querySelectorAll("[data-term-hide-all]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const scope = btn.closest("section") || document;
        scope.querySelectorAll("[data-term-card]").forEach((c) => setCardState(c, false));
      });
    });

    /* Optionaler Themen- und Suchfilter (z. B. im Grundwissen-Trainer B1) */
    document.querySelectorAll("[data-term-filter-scope]").forEach((scope) => {
      const filterBtns = scope.querySelectorAll("[data-term-filter]");
      const searchInp = scope.querySelector("[data-term-search]");
      const countEl = scope.querySelector("[data-term-count]");
      const scopeCards = Array.from(scope.querySelectorAll("[data-term-card]"));
      let activeCat = "all";

      function applyTermFilter() {
        const q = normalizeText(searchInp ? searchInp.value : "");
        let visible = 0;

        scopeCards.forEach((card) => {
          const cats = (card.dataset.termGroup || "").split(/\s+/).filter(Boolean);
          const matchesCat = activeCat === "all" || cats.includes(activeCat);
          const haystack = normalizeText(
            card.textContent + " " + (card.dataset.answer || "")
          );
          const matchesQuery = !q || haystack.includes(q);
          const show = matchesCat && matchesQuery;
          card.hidden = !show;
          if (show) visible += 1;
        });

        if (countEl) {
          countEl.textContent = visible + " von " + scopeCards.length + " Karten sichtbar";
        }
      }

      filterBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          filterBtns.forEach((b) => b.classList.remove("is-active"));
          btn.classList.add("is-active");
          activeCat = btn.dataset.termFilter;
          applyTermFilter();
        });
      });

      if (searchInp) {
        searchInp.addEventListener("input", applyTermFilter);
      }

      applyTermFilter();
    });
  }

  /* ------------------------------------------------------------------------
     2. Multiple-Choice-Aufgaben
     ------------------------------------------------------------------------ */

  function initMultipleChoice() {
    document.querySelectorAll("[data-mc-item]").forEach((item) => {
      const options = item.querySelectorAll(".mc-opt");
      const feedback = item.querySelector(".item-feedback");

      options.forEach((btn) => {
        btn.addEventListener("click", () => {
          options.forEach((o) => o.classList.remove("is-correct", "is-wrong"));
          const isCorrect = btn.dataset.correct === "true";
          btn.classList.add(isCorrect ? "is-correct" : "is-wrong");

          if (feedback) {
            feedback.className = "item-feedback " + (isCorrect ? "is-ok" : "is-err");
            feedback.textContent =
              btn.dataset.feedback ||
              (isCorrect ? "Richtig!" : "Noch nicht ganz – probiere es noch einmal.");
          }
        });
      });
    });
  }

  /* ------------------------------------------------------------------------
     3. Zuordnungs-Übung (Antippen links + rechts)
     ------------------------------------------------------------------------ */

  function initMatchExercises() {
    document.querySelectorAll("[data-match-exercise]").forEach((box) => {
      const leftBtns = Array.from(box.querySelectorAll("[data-match-left]"));
      const rightBtns = Array.from(box.querySelectorAll("[data-match-right]"));
      const statusEl = box.querySelector("[data-match-status]");
      const resetBtn = box.querySelector("[data-match-reset]");

      let selectedLeft = null;
      let selectedRight = null;
      let solvedCount = 0;

      function updateStatus(msg, cls) {
        if (!statusEl) return;
        statusEl.textContent = msg;
        statusEl.className = "item-feedback " + (cls || "");
      }

      function tryPair() {
        if (!selectedLeft || !selectedRight) return;
        const leftId = selectedLeft.dataset.matchLeft;
        const rightId = selectedRight.dataset.matchRight;

        if (leftId === rightId) {
          selectedLeft.classList.remove("is-selected");
          selectedRight.classList.remove("is-selected");
          selectedLeft.classList.add("is-solved");
          selectedRight.classList.add("is-solved");
          selectedLeft.disabled = true;
          selectedRight.disabled = true;
          solvedCount += 1;

          if (solvedCount === leftBtns.length) {
            updateStatus("Super! Alle Paare richtig zugeordnet.", "is-ok");
          } else {
            updateStatus(
              "Passt! (" + solvedCount + " von " + leftBtns.length + " Paaren gefunden)",
              "is-ok"
            );
          }
        } else {
          const a = selectedLeft;
          const b = selectedRight;
          a.classList.remove("is-selected");
          b.classList.remove("is-selected");
          a.classList.add("is-shake");
          b.classList.add("is-shake");
          updateStatus(
            "Diese beiden passen nicht zusammen – probiere eine andere Kombination.",
            "is-err"
          );
          setTimeout(() => {
            a.classList.remove("is-shake");
            b.classList.remove("is-shake");
          }, 650);
        }

        selectedLeft = null;
        selectedRight = null;
      }

      leftBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (btn.disabled) return;
          leftBtns.forEach((b) => b.classList.remove("is-selected"));
          btn.classList.add("is-selected");
          selectedLeft = btn;
          tryPair();
        });
      });

      rightBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (btn.disabled) return;
          rightBtns.forEach((b) => b.classList.remove("is-selected"));
          btn.classList.add("is-selected");
          selectedRight = btn;
          tryPair();
        });
      });

      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          solvedCount = 0;
          selectedLeft = null;
          selectedRight = null;
          [...leftBtns, ...rightBtns].forEach((b) => {
            b.disabled = false;
            b.classList.remove("is-selected", "is-solved", "is-shake");
          });
          updateStatus("", "");
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     4. Chronologie-Sortierung (Zeitstrahl-Übung)
     ------------------------------------------------------------------------ */

  function initTimelineExercises() {
    document.querySelectorAll("[data-timeline-exercise]").forEach((box) => {
      const list = box.querySelector("[data-timeline-list]");
      const checkBtn = box.querySelector("[data-timeline-check]");
      const solveBtn = box.querySelector("[data-timeline-solve]");
      const resetBtn = box.querySelector("[data-timeline-reset]");
      const summaryEl = box.querySelector("[data-timeline-summary]");

      if (!list) return;

      const initialOrder = Array.from(list.children);

      function refreshNumbersAndButtons() {
        const items = Array.from(list.children);
        items.forEach((item, idx) => {
          const posEl = item.querySelector(".timeline-item__pos");
          if (posEl) posEl.textContent = idx + 1 + ".";
          const upBtn = item.querySelector("[data-tl-up]");
          const downBtn = item.querySelector("[data-tl-down]");
          if (upBtn) upBtn.disabled = idx === 0;
          if (downBtn) downBtn.disabled = idx === items.length - 1;
        });
      }

      function clearMarks() {
        Array.from(list.children).forEach((item) => {
          item.classList.remove("is-correct", "is-wrong", "show-year");
        });
        if (summaryEl) {
          summaryEl.textContent = "";
          summaryEl.className = "score-summary";
        }
      }

      list.addEventListener("click", (e) => {
        const upBtn = e.target.closest("[data-tl-up]");
        const downBtn = e.target.closest("[data-tl-down]");
        if (!upBtn && !downBtn) return;

        const item = e.target.closest(".timeline-item");
        if (!item) return;

        clearMarks();
        if (upBtn && item.previousElementSibling) {
          list.insertBefore(item, item.previousElementSibling);
        } else if (downBtn && item.nextElementSibling) {
          list.insertBefore(item.nextElementSibling, item);
        }
        refreshNumbersAndButtons();
      });

      if (checkBtn) {
        checkBtn.addEventListener("click", () => {
          const items = Array.from(list.children);
          let right = 0;
          items.forEach((item, idx) => {
            const target = parseInt(item.dataset.order, 10);
            item.classList.remove("is-correct", "is-wrong");
            if (target === idx + 1) {
              right += 1;
              item.classList.add("is-correct", "show-year");
            } else {
              item.classList.add("is-wrong");
            }
          });

          if (summaryEl) {
            if (right === items.length) {
              summaryEl.textContent =
                "Perfekt! Alle " + items.length + " Ereignisse stehen in der richtigen Reihenfolge.";
              summaryEl.className = "score-summary item-feedback is-ok";
            } else {
              summaryEl.textContent =
                right + " von " + items.length + " an der richtigen Position – verschiebe die rot markierten Einträge.";
              summaryEl.className = "score-summary item-feedback is-err";
            }
          }
        });
      }

      if (solveBtn) {
        solveBtn.addEventListener("click", () => {
          const sorted = Array.from(list.children).sort(
            (a, b) => parseInt(a.dataset.order, 10) - parseInt(b.dataset.order, 10)
          );
          sorted.forEach((item) => {
            item.classList.remove("is-wrong");
            item.classList.add("is-correct", "show-year");
            list.appendChild(item);
          });
          refreshNumbersAndButtons();
          if (summaryEl) {
            summaryEl.textContent = "Chronologische Musterlösung eingeblendet.";
            summaryEl.className = "score-summary item-feedback is-ok";
          }
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          initialOrder.forEach((item) => list.appendChild(item));
          clearMarks();
          refreshNumbersAndButtons();
        });
      }

      refreshNumbersAndButtons();
    });
  }

  /* ------------------------------------------------------------------------
     5. Lückentext-Übungen (tolerant bei Groß-/Kleinschreibung & Umlauten)
     ------------------------------------------------------------------------ */

  function initGapExercises() {
    document.querySelectorAll("[data-gap-exercise]").forEach((box) => {
      const inputs = Array.from(box.querySelectorAll(".gap-input"));
      const checkBtn = box.querySelector("[data-gap-check]");
      const solveBtn = box.querySelector("[data-gap-solve]");
      const resetBtn = box.querySelector("[data-gap-reset]");
      const summaryEl = box.querySelector("[data-gap-summary]");

      function evaluate() {
        let correctCount = 0;
        let spellingWarnCount = 0;
        const containerFeedback = new Map();

        inputs.forEach((input) => {
          const accepted = (input.dataset.answer || "")
            .split("|")
            .map((a) => a.trim())
            .filter(Boolean);
          const userVal = input.value;
          const normUser = normalizeText(userVal);
          const foldedUser = foldGerman(userVal);
          const parentItem = input.closest("li, p, .gap-row");
          const hintEl = parentItem ? parentItem.querySelector(".gap-hint") : null;

          if (hintEl && !containerFeedback.has(hintEl)) {
            containerFeedback.set(hintEl, { msgs: [], states: [] });
          }

          input.classList.remove("is-correct", "is-accent-warn", "is-wrong");

          if (!normUser) {
            if (hintEl) containerFeedback.get(hintEl).states.push("empty");
            return;
          }

          const exactMatch = accepted.some((a) => normalizeText(a) === normUser);
          const umlautDiff =
            !exactMatch && accepted.some((a) => foldGerman(a) === foldedUser);

          if (exactMatch) {
            correctCount += 1;
            input.classList.add("is-correct");
            if (hintEl) containerFeedback.get(hintEl).states.push("ok");
          } else if (umlautDiff) {
            spellingWarnCount += 1;
            input.classList.add("is-accent-warn");
            if (hintEl) {
              const entry = containerFeedback.get(hintEl);
              entry.states.push("warn");
              entry.msgs.push("Inhaltlich richtig – prüfe noch Umlaute oder ß.");
            }
          } else {
            input.classList.add("is-wrong");
            if (hintEl) {
              const entry = containerFeedback.get(hintEl);
              entry.states.push("err");
              entry.msgs.push(
                input.dataset.hint
                  ? "Tipp: " + input.dataset.hint
                  : "Noch nicht ganz richtig – schau noch einmal oben in die Übersicht."
              );
            }
          }
        });

        containerFeedback.forEach((entry, hintEl) => {
          if (entry.states.every((s) => s === "empty")) {
            hintEl.textContent = "";
            hintEl.className = "gap-hint";
          } else if (entry.states.every((s) => s === "ok")) {
            hintEl.textContent = "Richtig!";
            hintEl.className = "gap-hint item-feedback is-ok";
          } else if (entry.msgs.length > 0) {
            hintEl.textContent = entry.msgs.join(" · ");
            const hasErr = entry.states.includes("err");
            hintEl.className = "gap-hint item-feedback " + (hasErr ? "is-err" : "is-warn");
          } else {
            hintEl.textContent = "Bisher richtig – ergänze noch die offene Lücke.";
            hintEl.className = "gap-hint item-feedback is-ok";
          }
        });

        if (summaryEl) {
          let msg = correctCount + " von " + inputs.length + " richtig";
          if (spellingWarnCount > 0) {
            msg += " (" + spellingWarnCount + "× Schreibung prüfen)";
          }
          summaryEl.textContent = msg;
        }
      }

      if (checkBtn) checkBtn.addEventListener("click", evaluate);

      inputs.forEach((inp) => {
        inp.addEventListener("keydown", (e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            evaluate();
          }
        });
      });

      if (solveBtn) {
        solveBtn.addEventListener("click", () => {
          inputs.forEach((input) => {
            const firstAnswer = (input.dataset.answer || "").split("|")[0].trim();
            input.value = firstAnswer;
            input.classList.remove("is-wrong", "is-accent-warn");
            input.classList.add("is-correct");
            const hintEl = input.closest("li, p, div")?.querySelector(".gap-hint");
            if (hintEl) {
              hintEl.textContent = "Musterlösung eingesetzt.";
              hintEl.className = "gap-hint item-feedback is-ok";
            }
          });
          if (summaryEl) summaryEl.textContent = "Alle Lösungen eingeblendet.";
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          inputs.forEach((input) => {
            input.value = "";
            input.classList.remove("is-correct", "is-accent-warn", "is-wrong");
            const hintEl = input.closest("li, p, div")?.querySelector(".gap-hint");
            if (hintEl) {
              hintEl.textContent = "";
              hintEl.className = "gap-hint";
            }
          });
          if (summaryEl) summaryEl.textContent = "";
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     6. NEU Q12: Abwägungs- & Kategorisierungs-Trainer (Pro/Contra, Urteile, AFB)
     ------------------------------------------------------------------------ */

  function initWeighExercises() {
    document.querySelectorAll("[data-weigh-exercise]").forEach((box) => {
      const items = Array.from(box.querySelectorAll("[data-weigh-item]"));
      const checkBtn = box.querySelector("[data-weigh-check]");
      const solveBtn = box.querySelector("[data-weigh-solve]");
      const resetBtn = box.querySelector("[data-weigh-reset]");
      const summaryEl = box.querySelector("[data-weigh-summary]");

      items.forEach((item) => {
        const btns = item.querySelectorAll("[data-weigh-choice]");
        btns.forEach((btn) => {
          btn.addEventListener("click", () => {
            btns.forEach((b) => {
              b.classList.remove("is-picked");
              b.setAttribute("aria-pressed", "false");
            });
            btn.classList.add("is-picked");
            btn.setAttribute("aria-pressed", "true");
            item.dataset.picked = btn.dataset.weighChoice;
            item.classList.remove("is-correct", "is-wrong");
          });
        });
      });

      if (checkBtn) {
        checkBtn.addEventListener("click", () => {
          let right = 0;
          let answered = 0;
          items.forEach((item) => {
            const expected = item.dataset.cat;
            const picked = item.dataset.picked || "";
            item.classList.remove("is-correct", "is-wrong");
            if (!picked) return;
            answered += 1;
            item.classList.add("show-explain");
            if (picked === expected) {
              right += 1;
              item.classList.add("is-correct");
            } else {
              item.classList.add("is-wrong");
            }
          });

          if (summaryEl) {
            if (answered === 0) {
              summaryEl.textContent = "Bitte triff zuerst bei den Aussagen eine Auswahl.";
              summaryEl.className = "score-summary item-feedback is-warn";
            } else if (right === items.length) {
              summaryEl.textContent = "Stark! Alle " + items.length + " Aussagen treffend eingeordnet.";
              summaryEl.className = "score-summary item-feedback is-ok";
            } else {
              summaryEl.textContent =
                right + " von " + items.length + " richtig – lies die kurzen Begründungen bei den markierten Aussagen.";
              summaryEl.className = "score-summary item-feedback is-err";
            }
          }
        });
      }

      if (solveBtn) {
        solveBtn.addEventListener("click", () => {
          items.forEach((item) => {
            const expected = item.dataset.cat;
            item.dataset.picked = expected;
            item.querySelectorAll("[data-weigh-choice]").forEach((btn) => {
              const isExpected = btn.dataset.weighChoice === expected;
              btn.classList.toggle("is-picked", isExpected);
              btn.setAttribute("aria-pressed", String(isExpected));
            });
            item.classList.remove("is-wrong");
            item.classList.add("is-correct", "show-explain");
          });
          if (summaryEl) {
            summaryEl.textContent = "Musterlösung mit Begründungen eingeblendet.";
            summaryEl.className = "score-summary item-feedback is-ok";
          }
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          items.forEach((item) => {
            delete item.dataset.picked;
            item.classList.remove("is-correct", "is-wrong", "show-explain");
            item.querySelectorAll("[data-weigh-choice]").forEach((btn) => {
              btn.classList.remove("is-picked");
              btn.setAttribute("aria-pressed", "false");
            });
          });
          if (summaryEl) {
            summaryEl.textContent = "";
            summaryEl.className = "score-summary";
          }
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     7. NEU Q12: Quellen-Beleg-Finder (Zeilen markieren & Zitierweise prüfen)
     ------------------------------------------------------------------------ */

  function initEvidenceExercises() {
    document.querySelectorAll("[data-evidence-exercise]").forEach((box) => {
      const lines = Array.from(box.querySelectorAll("[data-ev-line]"));
      const checkBtn = box.querySelector("[data-ev-check]");
      const solveBtn = box.querySelector("[data-ev-solve]");
      const resetBtn = box.querySelector("[data-ev-reset]");
      const summaryEl = box.querySelector("[data-ev-summary]");
      const citationHint = box.dataset.citation || "";

      lines.forEach((btn) => {
        btn.setAttribute("aria-pressed", "false");
        btn.addEventListener("click", () => {
          const picked = btn.classList.toggle("is-picked");
          btn.setAttribute("aria-pressed", String(picked));
          btn.classList.remove("is-correct", "is-wrong", "is-missed");
        });
      });

      if (checkBtn) {
        checkBtn.addEventListener("click", () => {
          let hits = 0;
          let expectedTotal = 0;
          let falsePositives = 0;

          lines.forEach((btn) => {
            const isTarget = btn.dataset.match === "true";
            const isPicked = btn.classList.contains("is-picked");
            btn.classList.remove("is-correct", "is-wrong", "is-missed");
            if (isTarget) expectedTotal += 1;

            if (isPicked && isTarget) {
              hits += 1;
              btn.classList.add("is-correct");
            } else if (isPicked && !isTarget) {
              falsePositives += 1;
              btn.classList.add("is-wrong");
            } else if (!isPicked && isTarget) {
              btn.classList.add("is-missed");
            }
          });

          if (summaryEl) {
            if (hits === expectedTotal && falsePositives === 0) {
              summaryEl.textContent =
                "Treffer! Alle " +
                expectedTotal +
                " Belegstellen gefunden." +
                (citationHint ? " Korrekter Zeilenbeleg: " + citationHint : "");
              summaryEl.className = "score-summary item-feedback is-ok";
            } else {
              summaryEl.textContent =
                hits +
                " von " +
                expectedTotal +
                " Belegen getroffen" +
                (falsePositives > 0 ? " (" + falsePositives + "× zu viel markiert)" : "") +
                " – gelb = fehlender Beleg, rot = passt nicht zur Frage.";
              summaryEl.className = "score-summary item-feedback is-err";
            }
          }
        });
      }

      if (solveBtn) {
        solveBtn.addEventListener("click", () => {
          lines.forEach((btn) => {
            const isTarget = btn.dataset.match === "true";
            btn.classList.remove("is-wrong", "is-missed");
            btn.classList.toggle("is-picked", isTarget);
            btn.classList.toggle("is-correct", isTarget);
            btn.setAttribute("aria-pressed", String(isTarget));
          });
          if (summaryEl) {
            summaryEl.textContent =
              "Belegstellen markiert." +
              (citationHint ? " Zitierhinweis: " + citationHint : "");
            summaryEl.className = "score-summary item-feedback is-ok";
          }
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          lines.forEach((btn) => {
            btn.classList.remove("is-picked", "is-correct", "is-wrong", "is-missed");
            btn.setAttribute("aria-pressed", "false");
          });
          if (summaryEl) {
            summaryEl.textContent = "";
            summaryEl.className = "score-summary";
          }
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     8. NEU Q12: Klausur- & Kolloquiums-Timer (Start / Pause / Zurücksetzen)
     ------------------------------------------------------------------------ */

  function initTimers() {
    document.querySelectorAll("[data-timer]").forEach((bar) => {
      const totalSeconds = Math.max(60, parseInt(bar.dataset.minutes || "10", 10) * 60);
      const displayEl = bar.querySelector("[data-timer-display]");
      const toggleBtn = bar.querySelector("[data-timer-toggle]");
      const resetBtn = bar.querySelector("[data-timer-reset]");
      let remaining = totalSeconds;
      let intervalId = null;

      function render() {
        if (!displayEl) return;
        const mins = Math.floor(remaining / 60);
        const secs = remaining % 60;
        displayEl.textContent =
          String(mins).padStart(2, "0") + ":" + String(secs).padStart(2, "0");
      }

      function stop() {
        if (intervalId) {
          clearInterval(intervalId);
          intervalId = null;
        }
        if (toggleBtn) toggleBtn.textContent = remaining === 0 ? "Neu starten" : "Start";
      }

      if (toggleBtn) {
        toggleBtn.addEventListener("click", () => {
          if (intervalId) {
            stop();
            return;
          }
          if (remaining === 0) remaining = totalSeconds;
          toggleBtn.textContent = "Pause";
          intervalId = setInterval(() => {
            remaining -= 1;
            render();
            if (remaining <= 0) {
              remaining = 0;
              render();
              stop();
            }
          }, 1000);
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          stop();
          remaining = totalSeconds;
          render();
        });
      }

      render();
    });
  }

  /* ------------------------------------------------------------------------
     9. Persönlicher Ampel-Check (localStorage pro Modul)
     ------------------------------------------------------------------------ */

  function initAmpel() {
    const moduleId = document.body.dataset.moduleId;
    const group = document.querySelector("[data-ampel]");
    if (!moduleId || !group) return;

    const buttons = group.querySelectorAll(".ampel-btn");
    const savedEl = document.querySelector("[data-ampel-saved]");
    const labels = {
      green: "Gespeichert: Sitzt sicher! (Nur lokal auf deinem Gerät gespeichert.)",
      yellow: "Gespeichert: Noch üben – schau vor der nächsten Klausur oder Abfrage kurz wieder rein.",
      red: "Gespeichert: Für die nächste Nachhilfestunde vorgemerkt."
    };

    function applyStatus(status, showMsg) {
      buttons.forEach((btn) => {
        const active = btn.dataset.status === status;
        btn.classList.toggle("is-selected", active);
        btn.setAttribute("aria-pressed", String(active));
      });
      if (savedEl && showMsg && labels[status]) {
        savedEl.textContent = labels[status];
      }
    }

    const existing = loadProgress()[moduleId];
    if (existing && existing.status) {
      applyStatus(existing.status, true);
    }

    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const status = btn.dataset.status;
        saveModuleStatus(moduleId, status);
        applyStatus(status, true);
      });
    });
  }

  /* ------------------------------------------------------------------------
     10. Direktlink-Kopierfunktion (praktisch für den Versand an Schüler)
     ------------------------------------------------------------------------ */

  function initCopyLinks() {
    document.querySelectorAll("[data-copy-link]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const rel = btn.dataset.copyLink;
        const url = rel ? new URL(rel, window.location.href).href : window.location.href;
        const originalText = btn.textContent;

        function confirmCopy() {
          btn.textContent = "Kopiert ✓";
          setTimeout(() => {
            btn.textContent = originalText;
          }, 1600);
        }

        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(url).then(confirmCopy).catch(() => {
            window.prompt("Direktlink kopieren:", url);
          });
        } else {
          window.prompt("Direktlink kopieren:", url);
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     11. Startseite (index.html): Filter, Suche & gespeicherter Lernstand
     ------------------------------------------------------------------------ */

  function initHomeLibrary() {
    const filterTabs = document.querySelectorAll("[data-filter]");
    const searchInput = document.querySelector("[data-search]");
    const groups = document.querySelectorAll("[data-group]");
    const cards = document.querySelectorAll("[data-module-card]");

    if (!cards.length) return;

    const progress = loadProgress();
    const statusText = {
      green: "Sitzt sicher",
      yellow: "Noch üben",
      red: "Frage offen"
    };

    const readyCards = Array.from(cards).filter((c) => c.classList.contains("module-card--ready"));
    let greenCount = 0;

    readyCards.forEach((card) => {
      const id = card.dataset.moduleCard;
      const entry = progress[id];
      const slot = card.querySelector("[data-progress-slot]");
      if (entry && entry.status && slot) {
        slot.textContent = statusText[entry.status] || "";
        slot.className = "status-tag status-tag--" + entry.status;
        if (entry.status === "green") greenCount += 1;
      }
    });

    const progressCounter = document.querySelector("[data-progress-counter]");
    if (progressCounter) {
      progressCounter.textContent = greenCount + " von " + readyCards.length;
    }

    let activeFilter = "all";

    function applyFilter() {
      const q = normalizeText(searchInput ? searchInput.value : "");

      groups.forEach((group) => {
        const groupKey = group.dataset.group;
        const groupCards = group.querySelectorAll("[data-module-card]");
        let visibleInGroup = 0;

        groupCards.forEach((card) => {
          const isReady = card.classList.contains("module-card--ready");
          const matchesCat =
            activeFilter === "all" ||
            (activeFilter === "ready" ? isReady : activeFilter === groupKey);
          const matchesQuery = !q || normalizeText(card.textContent).includes(q);
          const show = matchesCat && matchesQuery;
          card.hidden = !show;
          if (show) visibleInGroup += 1;
        });

        group.querySelectorAll("[data-lb-block]").forEach((lb) => {
          const anyVisible = Array.from(lb.querySelectorAll("[data-module-card]")).some(
            (c) => !c.hidden
          );
          lb.hidden = !anyVisible;
        });

        group.hidden = visibleInGroup === 0;
      });
    }

    filterTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        filterTabs.forEach((t) => t.classList.remove("is-active"));
        tab.classList.add("is-active");
        activeFilter = tab.dataset.filter;
        applyFilter();
      });
    });

    if (searchInput) {
      searchInput.addEventListener("input", applyFilter);
    }
  }

  /* ------------------------------------------------------------------------
     Initialisierung
     ------------------------------------------------------------------------ */

  document.addEventListener("DOMContentLoaded", () => {
    initTermCards();
    initMultipleChoice();
    initMatchExercises();
    initTimelineExercises();
    initGapExercises();
    initWeighExercises();
    initEvidenceExercises();
    initTimers();
    initAmpel();
    initCopyLinks();
    initHomeLibrary();
  });
})();
