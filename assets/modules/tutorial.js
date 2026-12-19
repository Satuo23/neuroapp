import { bindChoiceControls } from "./choice-controls.js";
import { esc } from "./data.js";
const examples = [
  ["The word RED appears in blue ink. The cue says “ink”.", "Blue", "Red"],
  ["Which direction does the central arrow point?  ← → ←", "Right", "Left"],
  ["A letter K appears. The target is X.", "Let it pass", "Respond"],
  ["A No-Go signal appears.", "Withhold the response", "Press Respond"],
  [
    "The diamond appears above and to the right of fixation.",
    "Upper right",
    "Lower left",
  ],
  [
    "You see cyan circles and amber diamonds. Is a cyan diamond present?",
    "Absent",
    "Present",
  ],
  [
    "When the particles stop, which ones should you select?",
    "The originally highlighted particles",
    "The nearest particles",
  ],
  [
    "The interruption ends. What comes next?",
    "Return to the number rule",
    "Keep following the interruption",
  ],
  [
    "The target is X. You see X after several other letters.",
    "Respond",
    "Wait for two Xs",
  ],
  ["A large H is made of small S letters. The cue is “local”.", "S", "H"],
  [
    "During divided attention, where should you direct your focus?",
    "Across all three sounds",
    "Only to the loudest sound",
  ],
  ["The reference and probe have equal pitch.", "Same", "Different"],
  ["A probe is panned to the right headphone channel.", "Right", "Left"],
  ["Both rhythms have the same sequence of intervals.", "Same", "Different"],
  [
    "The monitored stream contains two closely spaced events.",
    "Repeated event",
    "No repeat",
  ],
  ["You are still waiting for the signal.", "Wait", "Respond now"],
  ["The target is ◇. Which symbol matches?", "◇", "△"],
  ["The key maps △ to 3. Decode △.", "3", "2"],
  ["The manifest reads 4 7 2. The arrival reads 4 2 7. What do you do?", "Hold the cargo", "Pass the cargo"],
  [
    "The target is △ ○ □. The stream contains exactly that pattern.",
    "Present",
    "Absent",
  ],
  ["The digits in the stream were 3 then 7.", "3 · 7", "7 · 3"],
  ["What is 6 + 7?", "13", "12"],
  [
    "Which detail belongs in a summary of a cooling experiment?",
    "The starting water temperatures",
    "The folder colour",
  ],
  [
    "The rule is “above or below five”. Classify 8.",
    "Above five",
    "Below five",
  ],
  [
    "A previously reliable rule starts producing errors.",
    "Test another sorting rule",
    "Ignore the feedback",
  ],
  ["Channel α stops being stable.", "Try the other channel", "Always choose α"],
  [
    "A square appears and you hear a tone.",
    "Square + tone",
    "Square + silence",
  ],
  [
    "Lux sees the spark land on Moon, then sleeps while it moves to Sun. Where will Lux look first?",
    "Moon",
    "Sun",
  ],
  ["Choose a synonym for brief.", "Short", "Lengthy"],
  ["Which concept is closest to violin?", "Instrument", "Mineral"],
  [
    "You entered “cat” twice in an animal category. How many unique words?",
    "One",
    "Two",
  ],
  [
    "“The tentative estimate may change.” What does tentative mean?",
    "Provisional",
    "Certain",
  ],
  [
    "A finding comes from one town. Which inference fits the evidence?",
    "It describes this sample.",
    "It applies equally to every town.",
  ],
  [
    "Choose the grammatical sentence.",
    "The results support the claim.",
    "The results supports the claim.",
  ],
  [
    "Two translations preserve the same meaning with different wording.",
    "Both may be valid.",
    "Only one wording can be correct.",
  ],
  [
    "Which information should support your answer?",
    "Details from the spoken passage",
    "How familiar the voice sounds",
  ],
  [
    "What should survive a shorter explanation?",
    "The central relationship",
    "Every descriptive phrase",
  ],
  [
    "“The road is icy, so travel may be slow.” Identify the premise.",
    "The road is icy.",
    "Travel may be slow.",
  ],
  [
    "When should you reveal the reference definition?",
    "After attempting recall",
    "Before attempting recall",
  ],
  [
    "You notice that attention has drifted. What does the exercise invite?",
    "Notice it and choose a focus.",
    "Judge the thought as a mistake.",
  ],
  ["Each row goes circle, square, triangle. What follows circle and square?", "Triangle", "Circle"],
  ["A moon equals three units. How many units balance two moons?", "Six", "Three"],
];
export function addTutorialCheck(host, game, mode, signal) {
  let example = examples[game.id - 1];
  if (game.id === 1 && mode === "Auditory Stroop")
    example = [
      "The word “low” is spoken at a high pitch. Identify its pitch.",
      "High",
      "Low",
    ];
  if (game.id === 4 && mode === "Auditory")
    example = [
      "The low No-Go tone sounds.",
      "Withhold the response",
      "Press Respond",
    ];
  if (game.id === 11 && mode === "Aurora Sound")
    example = ["On a Both beat, the horn plays twice and the bell once. Does that count?", "No, both must double", "Yes, either can double"];
  if (game.id === 26)
    example = ["Sun docked west. Where does Moon go on that route?", "East", "West"];
  if (game.id === 30)
    example = ["Which pair contains a broken link?", "Compass · temperature", "Clock · time"];
  if (game.id === 34)
    example = ["The ferry docked before the bell rang. Which happened first?", "The ferry docked", "The bell rang"];
  if (game.id === 39)
    example = ["The glass broke with one tap. Which word fits?", "Fragile", "Sturdy"];
  if (game.id === 40 && mode === "The Return")
    example = ["In Return, one koi gets a star and another gets a diamond. Which do you choose when they stop?", "The first koi with the star", "The second koi with the diamond"];
  const [question, correct, other] = example,
    answers = Math.random() < 0.5 ? [correct, other] : [other, correct];
  const block = document.createElement("div");
  block.className = "cue-check";
  block.innerHTML =
    "<h3>" +
    esc(question) +
    '</h3><small>Use ← or →, or swipe toward your answer</small><div class="choicebar">' +
    answers
      .map(
        (ans, i) =>
          '<button class="btn secondary" data-cue="' +
          i +
          '">' +
          esc(ans) +
          "</button>",
      )
      .join("") +
    '</div><p role="status"></p>';
  host.querySelector(".tutorialsteps").replaceWith(block);
  const buttons = [...block.querySelectorAll("button")];
  bindChoiceControls(block, buttons, () => block.isConnected && !buttons[0].disabled, signal);
  buttons.forEach(
    (button) =>
      (button.onclick = () => {
        const ok = answers[Number(button.dataset.cue)] === correct;
        block.querySelector("p").textContent = ok
          ? "Correct. You are ready to practise."
          : "Review the cue and try again.";
        if (ok) {
          block.querySelectorAll("button").forEach((b) => (b.disabled = true));
          button.className = "btn outline";
        }
      }),
  );
}
