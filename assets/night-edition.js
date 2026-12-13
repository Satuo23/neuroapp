import { caseStep } from "./modules/cases.js";
// Each dispatch has an ambiguous word, three lines of copy and three readings.
// The evidence index points to the line that distinguishes the intended reading.
globalThis.NeuroforgeEdition = (() => {
  const practice = [
    ["held","City desk",["The editor [held] the story.","She waited for a second witness before sending it to print.","At six the next crew took over."],1,["Delayed publication","Kept in her hands","Believed to be true"]],
    ["dry","Culture",["Every punchline landed with a perfectly straight face.","The critic described the delivery as [dry].","The club booked another show."],0,["Deliberately unemotional","Difficult to hear","Lacking material"]]
  ];
  const dispatches = [
    ["qualified","City hall",["The councillor [qualified] her support for the bridge.","She backed the design only if inspectors cleared the foundations.","The meeting ended after midnight."],1,["Made conditional","Earned a credential","Withdrew completely"]],
    ["strike","Theatre",["The actors took a final bow.","The crew began to [strike] the set.","By morning the scenery was packed into a van."],2,["Dismantle","Collide with","Refuse work on"]],
    ["float","Finance",["The company will sell shares to the public for the first time.","Its board approved the [float].","A statement reached the desk on Monday."],0,["Stock market debut","Short-term loan","Cash for giving change"]],
    ["fine","Arts",["The engraver chose a [fine] point.","She tested it on scrap metal.","It cut a line scarcely wider than a hair."],2,["Very slender","Highly praised","Financial penalty"]],
    ["table","World desk",["The chair asked for the motion to be listed for debate today.","The delegation agreed to [table] it.","The clerk recorded the vote."],0,["Present for discussion","Set aside for later","Arrange in columns"]],
    ["credit","Film",["The restored film has a new [credit].","It names the musician who wrote the lost score.","The print arrives tomorrow."],1,["Attribution of work","Loan for production","Balance on an account"]],
    ["run","Publishing",["Only five hundred copies will come off the press.","The publisher announced a short [run].","Copies go on sale on Friday."],0,["Printing batch","Journey on foot","Spell in office"]],
    ["green","Sports",["The keeper looked [green].","This was her first match at any level.","Her team wore white."],1,["Inexperienced","Environmentally friendly","Feeling unwell"]],
    ["sharp","Music",["At rehearsal the first note sounded [sharp].","The soloist tried it once more.","A tuner showed it above the intended pitch."],2,["Too high in pitch","Harshly criticised","Crisply articulated"]],
    ["field","Sports",["The coach will [field] a new player.","Her name appears in the starting lineup.","Tickets went on sale last week."],1,["Select to play","Answer a question","Catch a ball"]],
    ["flat","Business",["Sales matched last quarter almost exactly.","The market report called demand [flat].","The figures arrived before lunch."],0,["Showing no growth","Sold at a discount","Spread over a wide area"]],
    ["pitch","Design",["The studio prepared a [pitch].","The meeting moved upstairs.","A ten-minute presentation would persuade the client to hire them."],2,["Proposal to win work","Angle of a surface","Frequency of a tone"]],
    ["screen","Health",["At the new clinic nurses will [screen] visitors.","A short check identifies people who need further tests.","The entrance faces the river."],1,["Check for early signs","Shield from view","Show a recording to"]],
    ["reserve","Culture",["The interviewer described the guest’s [reserve].","The conversation lasted an hour.","Even on familiar topics she kept her feelings to herself."],2,["Emotional restraint","Backup supply","Advance booking"]],
    ["draw","Sport",["Neither side scored the winning goal.","The reporter filed the [draw] story.","The stadium emptied slowly."],0,["Tied result","Selection by lottery","Power to attract viewers"]],
    ["bound","Travel",["The ferry was [bound] for Skye.","Its next scheduled stop was the island harbour.","Passengers boarded at dawn."],1,["Travelling towards","Tied firmly","Certain to succeed"]],
    ["charge","Courts",["Prosecutors accused the official of taking a bribe.","The [charge] was read aloud.","The hearing resumed after lunch."],0,["Formal accusation","Price for a service","Instruction to a jury"]],
    ["current","River desk",["A strong [current] surprised the crew.","They put their oars away.","The water carried their boat downstream without a stroke."],2,["Flow of water","Movement of electricity","Prevailing public mood"]],
    ["draft","Books",["The author sent in a [draft].","Whole chapters still had to be revised.","The editor opened the envelope."],1,["Preliminary version","Order for payment","Current of cool air"]],
    ["cast","Craft",["Molten bronze filled the hollow mould.","The maker [cast] the figure.","Visitors watched from the doorway."],0,["Formed in a mould","Assigned a role","Threw through the air"]],
    ["relief","Heritage",["The museum unveiled a stone [relief].","Its figures rise just slightly above the background.","The gallery opened at noon."],1,["Raised carving","Feeling of ease","Replacement on duty"]],
    ["register","Language",["The speech shifted [register].","Listeners stayed until the end.","Formal legal phrasing gave way to everyday slang."],2,["Style of language","List of names","Range of musical notes"]],
    ["proof","Print desk",["The editor received a [proof].","It was a sample page to check before printing the full edition.","The courier signed the log."],1,["Trial impression","Decisive evidence","Measure of strength"]],
    ["settled","Courts",["The parties signed an agreement ending the dispute.","The evening brief said they had [settled].","Their lawyers left separately."],0,["Reached a resolution","Moved into a home","Sank to the bottom"]],
    ["break","Sports",["The match turned on a [break].","Rain clouds gathered overhead.","The receiver took the game from the player who was serving."],2,["Win against serve","Pause in play","Damaged piece of equipment"]],
    ["bar","Music",["The conductor repeated one [bar].","The players went back to the four beats between two vertical lines.","The hall was nearly empty."],1,["Measure of music","Barrier to entry","Counter for drinks"]],
    ["season","Food",["The chef stopped to [season] the broth.","Lunch service had begun.","A pinch of salt brought out the flavour."],2,["Adjust the flavour","Allow to mature","Prepare a pan for use"]],
    ["castoff","Fashion",["The jacket had been given away by its previous owner.","The designer called it a [castoff].","It appeared in the opening look."],0,["Discarded garment","Freshly made sample","Piece cut from a pattern"]],
    ["spare","Architecture",["The critic called the interior [spare].","Bare walls and a single bench were its only features.","The building opened on Saturday."],1,["Minimally furnished","Available as a backup","Unoccupied for now"]],
    ["lead","Reporting",["The witness offered a [lead].","The reporter opened a notebook.","A bus ticket pointed to a station nobody had checked."],2,["Clue to pursue","Opening paragraph","Position in front"]]
  ];
  function trial(c, {history, shuffle, esc}) {
    const file=caseStep(c);
    if (!file && !c.memory.editionOrder) {
      const seen = new Map();
      if (!c.practice) {
        for (const session of history().filter(s => s.game === 32)) {
          const date = Date.parse(session.date);
          for (const t of session.trials) {
            if (t.condition === "Night Edition") seen.set(t.target, Math.max(date, seen.get(t.target) || 0));
          }
        }
      }
      c.memory.editionOrder = c.practice ? practice.map(d => d[0]) :
        shuffle(dispatches.map(d => d[0])).sort((a,b) => (seen.get(a)||0) - (seen.get(b)||0));
    }
    const word = file?.row[0] ?? c.memory.editionOrder[c.index];
    const [, desk, lines, evidenceIndex, readings] = file?.row ?? (c.practice ? practice : dispatches).find(d => d[0] === word);
    const strip = text => text.replace(/\[|\]/g,"");
    const meaningChoices = shuffle(readings);
    const evidenceChoices = shuffle(lines.map(strip));
    const clue = strip(lines[evidenceIndex]);
    let stage = "meaning";
    let assisted = false;
    const used = new Set();
    const story = lines.map((line, i) => '<span data-line="' + i + '">' +
      esc(line).replace("[" + esc(word) + "]","<mark>" + esc(word) + "</mark>") + "</span>").join(" ");
    const t = {
      condition: file?"Evidence":"Night Edition", lead:file?.lead, fork:file?.fork, target: word, answer: 0, choices: meaningChoices,
      prompt: "What does “" + word + "” mean here?",
      stim: '<article class="edition '+(file?"detective":"")+'"><div class="edition-window" aria-hidden="true"></div>' +
        '<div class="edition-page"><div class="edition-mast">'+(file?esc(desk):"The Night Edition")+'</div>' +
        '<div class="edition-folio"><span>' + esc(file?.place||desk) + '</span><span>'+(file?'Clue ':'Dispatch ') + String(c.index+1).padStart(2,"0") +
        '</span></div><p class="edition-copy">' + story + '</p><div class="edition-seal" hidden>'+(file?"Filed":"Published")+'</div></div></article>',
      setup(v) {
        v.area.querySelector(".response-title").textContent = "1 / 2 · Choose the meaning";
        v.ready();
      },
      advance(i, v) {
        const correct = stage === "meaning" ? readings[0] : clue;
        const buttons = [...v.area.querySelectorAll("[data-choice]")];
        if (used.has(i)) return false;
        if (t.choices[i] !== correct) {
          assisted = true;
          used.add(i);
          buttons[i].disabled = true;
          v.area.querySelector(".trialmessage").textContent = stage === "meaning" ?
            "Read all three lines. Which meaning fits the events?" : "Find the detail that rules out the other meanings.";
          buttons.find(b => !b.disabled)?.focus({preventScroll:true});
          return false;
        }
        if (stage === "evidence") return true;
        stage = "evidence";
        used.clear();
        t.choices = evidenceChoices;
        t.answer = evidenceChoices.indexOf(clue);
        v.prompt("Which line supports that meaning?");
        v.area.querySelector(".response-title").textContent = "2 / 2 · Find the evidence";
        v.area.querySelector(".trialmessage").textContent = "Meaning confirmed · " + readings[0];
        buttons.forEach((btn,n) => {
          btn.disabled = false;
          btn.querySelector(".answer-content").textContent = evidenceChoices[n];
        });
        v.area.querySelector(".edition").classList.add("proofing");
        buttons[0].focus({preventScroll:true});
        return false;
      },
      check: () => !assisted,
      annotate: () => (file?file.place:"Published")+(assisted?" with a retry":" on the first try"),
      reveal(stim) {
        stim.querySelector(".edition").classList.add("printed");
        stim.querySelector('[data-line="'+evidenceIndex+'"]').classList.add("sourced");
        stim.querySelector(".edition-seal").hidden = false;
        const arena = stim.closest(".arena");
        arena.querySelector(".trialmessage").textContent = "";
        arena.querySelector("#prompt").textContent = file?"Evidence filed":"Dispatch in print";
        if(file)return file.ending || (assisted?"Recovered with a hint":"Evidence secured")+" · "+word+" — "+readings[0];
        return assisted ? "Published with a retry" : "Published on the first try";
      },
      manualContinue: true
    };
    return t;
  }
  return { trial };
})();
