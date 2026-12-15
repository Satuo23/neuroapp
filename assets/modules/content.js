import { grammar, clarity, journeys, categories, glassWords } from "../language/decks.js";
export const vocab = [
  [
    "brief",
    "short",
    "lasting a short time",
    "lengthy",
    "The brief pause let both speakers gather their thoughts.",
    "kısa",
  ],
  [
    "calm",
    "tranquil",
    "free of disturbance",
    "agitated",
    "The harbour remained calm after the storm.",
    "sakin",
  ],
  [
    "eager",
    "keen",
    "showing strong interest",
    "reluctant",
    "The eager volunteers arrived before sunrise.",
    "hevesli",
  ],
  [
    "scarce",
    "limited",
    "available in small amounts",
    "abundant",
    "Fresh water was scarce during the long summer.",
    "kıt",
  ],
  [
    "fragile",
    "delicate",
    "easily damaged",
    "robust",
    "The fragile sample travelled in a padded case.",
    "kırılgan",
  ],
  [
    "coherent",
    "consistent",
    "forming a logical whole",
    "disjointed",
    "A coherent explanation connected the findings.",
    "tutarlı",
  ],
  [
    "tentative",
    "provisional",
    "open to revision",
    "definitive",
    "The team offered a tentative interpretation.",
    "geçici",
  ],
  [
    "subtle",
    "nuanced",
    "difficult to detect immediately",
    "obvious",
    "The two proposals differed in subtle ways.",
    "ince",
  ],
  [
    "resilient",
    "adaptable",
    "able to recover after disruption",
    "vulnerable",
    "The resilient system recovered after a power cut.",
    "dayanıklı",
  ],
  [
    "prudent",
    "cautious",
    "showing careful judgment",
    "reckless",
    "A prudent decision allowed time to check the evidence.",
    "ihtiyatlı",
  ],
  [
    "salient",
    "prominent",
    "especially noticeable or relevant",
    "inconspicuous",
    "One salient detail changed the interpretation.",
    "belirgin",
  ],
  [
    "elusive",
    "evasive",
    "difficult to find or define",
    "accessible",
    "A precise explanation remained elusive.",
    "ele avuca sığmaz",
  ],
  [
    "inherent",
    "intrinsic",
    "belonging to the nature of something",
    "extrinsic",
    "There was inherent uncertainty in the estimate.",
    "içkin",
  ],
  [
    "lucid",
    "clear",
    "expressed with clarity",
    "obscure",
    "Her lucid account helped the group agree.",
    "açık",
  ],
  [
    "plausible",
    "credible",
    "reasonably believable",
    "implausible",
    "The evidence supported a plausible account.",
    "akla yatkın",
  ],
  [
    "parsimonious",
    "economical",
    "using few assumptions",
    "extravagant",
    "The parsimonious model explained both observations.",
    "yalın",
  ],
  [
    "equivocal",
    "ambiguous",
    "open to several interpretations",
    "unequivocal",
    "The equivocal result warranted another trial.",
    "belirsiz",
  ],
  [
    "contingent",
    "conditional",
    "depending on other conditions",
    "unconditional",
    "The conclusion was contingent on the sample size.",
    "koşula bağlı",
  ],
  [
    "empirical",
    "observational",
    "grounded in observation or experiment",
    "speculative",
    "The team gathered empirical evidence.",
    "deneysel",
  ],
  [
    "convergent",
    "approaching agreement",
    "moving towards a common point",
    "divergent",
    "Convergent findings emerged from different methods.",
    "yakınsak",
  ],
];
export const translations = [
  ...journeys.map(pair=>pair.map(parts=>parts.join(" "))),
  ["Her sabah yürüyüşe çıkıyorum.", "I go for a walk every morning."],
  [
    "Bu fikri başka bir şekilde açıklayabilir misin?",
    "Can you explain this idea in another way?",
  ],
  ["Toplantıdan önce raporu okuduk.", "We read the report before the meeting."],
  [
    "Veriler ilk tahminimizi desteklemiyor.",
    "The data do not support our initial prediction.",
  ],
  [
    "Belirsizlik, karar vermenin kaçınılmaz bir parçasıdır.",
    "Uncertainty is an inevitable part of decision-making.",
  ],
  [
    "Bir sistemin dayanıklılığı, değişime verdiği tepkiye bağlıdır.",
    "A system’s resilience depends on its response to change.",
  ],
  [
    "Fiyat değişimleri her zaman değer değişimlerini yansıtmaz.",
    "Price changes do not always reflect changes in value.",
  ],
  [
    "Bilginin sınırlarını kabul etmek, araştırmanın başlangıcıdır.",
    "Accepting the limits of knowledge is the beginning of inquiry.",
  ],
  ["Anahtarları mutfak masasının üzerinde bıraktım.", "I left the keys on the kitchen table."],
  ["Otobüsü kaçırınca eve yürüdük.", "When we missed the bus, we walked home."],
  ["Bir sonraki tren hangi perondan kalkıyor?", "Which platform does the next train leave from?"],
  ["Çayı biraz daha demleyelim.", "Let's let the tea steep a little longer."],
  ["Bu ceketin daha küçük bir bedeni var mı?", "Do you have this jacket in a smaller size?"],
  ["Yağmur dinene kadar burada bekleyebiliriz.", "We can wait here until the rain stops."],
  ["Yolun karşısındaki fırın pazar günleri kapalı.", "The bakery across the street is closed on Sundays."],
  ["Tuz yerine yanlışlıkla şeker koydum.", "I accidentally added sugar instead of salt."],
  ["Kayıp çantayı bulan kişi beni aradı.", "The person who found the missing bag called me."],
  ["Seni duyamadım. Son cümleyi tekrar eder misin?", "I couldn't hear you. Could you repeat the last sentence?"],
  ["Haritayı indirdiğimiz için yolu kolayca bulduk.", "We found our way easily because we had downloaded the map."],
  ["Biletleri almadan önce saatleri kontrol edelim.", "Let's check the times before buying the tickets."],
  ["Bana haber verseydin sana yardım edebilirdim.", "If you had let me know, I could have helped you."],
  ["Kendine biraz daha zaman tanı.", "Give yourself a little more time."],
  ["Adını hatırlıyorum ama nerede tanıştığımızı unuttum.", "I remember your name, but I've forgotten where we met."],
  ["Gürültüye rağmen bebek uyumaya devam etti.", "Despite the noise, the baby kept sleeping."],
  ["Kimin önce konuşacağına henüz karar vermedik.", "We haven't decided who will speak first yet."],
  ["Bu sorunun birden fazla doğru cevabı olabilir.", "This question may have more than one correct answer."],
  ["Sonuçları açıklamakla onları yorumlamak aynı şey değil.", "Announcing the results and interpreting them are two different things."],
  ["Deneyi tekrarlamak için yeni bir örneğe ihtiyacımız var.", "We need a new sample to repeat the experiment."],
  ["Eksik sayfayı bulana kadar dosyayı göndermeyelim.", "Let's wait until we find the missing page before sending the file."],
  ["Köprü onarılırken trafik eski yola yönlendirildi.", "Traffic was diverted to the old road while the bridge was being repaired."],
  ["Davetini kabul etmek isterdim ama o gün şehir dışında olacağım.", "I would have liked to accept your invitation, but I'll be out of town that day."],
  ["Karar ne olursa olsun gerekçesini bilmek istiyorum.", "Whatever the decision, I want to know the reason for it."],
];
export const grammarSentences = [
  ...grammar,
  ["Careful observations often reveal unexpected patterns.", "Careful observations often reveals unexpected patterns.", "Careful observations often revealing unexpected patterns."],
  ["The results support a narrower conclusion.", "The results supports a narrower conclusion.", "The results supporting a narrower conclusion."],
  ["Each observer records a separate response.", "Each observer record a separate response.", "Each observers records a separate response."],
  ["The team compared both explanations yesterday.", "The team compare both explanations yesterday.", "The team has compare both explanations yesterday."],
  ["Three postcards arrived before lunch.", "Three postcards arrives before lunch.", "Three postcards has arrived before lunch."],
  ["The woman near the windows holds the map.", "The woman near the windows hold the map.", "The woman near the windows have held the map."],
  ["Both lanterns were glowing at dawn.", "Both lanterns was glowing at dawn.", "Both lanterns is glowing at dawn."],
  ["The narrowest path leads to the lake.", "The narrowest path lead to the lake.", "The narrowest path have led to the lake."],
  ["We have already packed our bags.", "We have already pack our bags.", "We has already packed our bags."],
  ["Neither of the keys fits the lock.", "Neither of the keys have fitted the lock yesterday.", "Neither of the keys fitting the lock."],
  ["My sister taught me to skate.", "My sister teached me to skate.", "My sister has teach me to skate."],
  ["The notes on the piano belong to Sam.", "The notes on the piano belongs to Sam.", "The notes on the piano has belonged to Sam."],
];
export const claritySentences = [
  ...clarity,
  ["The guide unlocked the gate.", "The guide carried out the unlocking of the gate.", "The gate was the object of an unlocking performed by the guide."],
  ["We postponed the match because it rained.", "The match was something we postponed due to the fact that it rained.", "In light of the fact that it rained, a postponement of the match was made by us."],
  ["Please reply by Friday.", "Please provide a response no later than the day of Friday.", "It is requested that you make a reply by the time Friday ends."],
  ["The nurse checked the label twice.", "The nurse made two separate checks of the label in question.", "The label in question received a total of two checks from the nurse."],
  ["Maya found a crack in the lens.", "A crack was something that Maya found in the lens.", "Maya made a finding of a crack located in the lens."],
  ["The bridge reopened at noon.", "Noon was the time at which the reopening of the bridge took place.", "The bridge underwent a reopening at the hour of noon."],
  ["Bring a coat for the evening walk.", "For the walk that takes place in the evening, a coat should be brought by you.", "You should make sure to bring along a coat for the purposes of the evening walk."],
  ["The crew tested the alarm before departure.", "The crew carried out a test of the alarm before the time of departure.", "Before departure occurred, testing of the alarm was undertaken by the crew."],
  ["The new lamp uses less power.", "The new lamp consumes power in an amount that is smaller.", "A reduction in the quantity of power used is a feature of the new lamp."],
  ["Read both signs before crossing.", "Prior to carrying out a crossing, engage in a reading of both signs.", "Reading both of the signs is an activity to complete before a crossing is undertaken."],
  ["We need two volunteers.", "Two volunteers are what we are in need of.", "There is a need on our part for two people acting as volunteers."],
  ["The fog hid the island.", "The island was a place that the fog hid from view.", "A hiding of the island from view was brought about by the fog."],
];
export const passages = [
  [
    "Neuroscience",
    "Learning a sequence",
    "Two groups practised the same unfamiliar sequence of finger movements. One group repeated the sequence without a break. The other used the same total practice time across three shorter blocks. The next morning, the spaced group made fewer errors. Both groups were tested on the practised sequence. The researchers did not test different movements or everyday skills.",
    [
      "What was held equal?",
      "Total practice time",
      "Number of breaks",
      "Next-day accuracy",
    ],
    [
      "Which conclusion follows?",
      "Spacing helped performance on this sequence",
      "Spacing improves all movement",
      "The groups used different sequences",
    ],
    [
      "What could a break change?",
      "The distribution of practice across time",
      "The number of fingers available",
      "The meaning of an error",
    ],
    [
      "Which question remains open?",
      "Whether benefits extend to other sequences",
      "Whether the groups practised",
      "Whether errors were counted",
    ],
    [
      "How could transfer be tested?",
      "Include a new movement sequence",
      "Repeat only the same test",
      "Remove the delayed test",
    ],
  ],
  [
    "Psychology",
    "Remembering a route",
    "Visitors learned a route through a virtual town. Half described the turns from memory. Half reread the same directions. A week later the recall group navigated more accurately. Everyone had the same initial exposure, but the researchers did not measure how much effort each visitor invested. The difference therefore supports retrieval practice while leaving room for other explanations.",
    [
      "What did the recall group do?",
      "Describe turns from memory",
      "Read extra directions",
      "Explore a new town",
    ],
    [
      "What can be inferred?",
      "Retrieval may aid delayed navigation",
      "Everyone used equal effort",
      "Rereading prevents learning",
    ],
    [
      "What might explain a group difference?",
      "Different levels of mental effort",
      "A different virtual town",
      "An extra week of learning",
    ],
    [
      "What was unmeasured?",
      "Effort during practice",
      "Route accuracy",
      "Initial exposure",
    ],
    [
      "Which follow-up is informative?",
      "Record effort in both groups",
      "Change every route and delay",
      "Remove the comparison group",
    ],
  ],
  [
    "Philosophy",
    "Testing a principle",
    "A council used one principle to allocate assistance: help the household facing the greatest immediate need. During a hearing, a resident described a small intervention that could prevent a much larger hardship next month. The council recognised that its principle addressed present urgency but said little about prevention. It decided to compare both consequences before revising the rule.",
    [
      "What guided the original rule?",
      "Immediate need",
      "Household age",
      "Total income alone",
    ],
    [
      "What did the example reveal?",
      "A limit to the rule’s scope",
      "The value of ignoring urgency",
      "That all prevention succeeds",
    ],
    [
      "Why reconsider the principle?",
      "A future harm might be preventable",
      "There was no present need",
      "The original rule was illegal",
    ],
    [
      "Which assumption needs checking?",
      "The intervention will reduce later hardship",
      "The council met",
      "A resident spoke",
    ],
    [
      "What evidence helps the decision?",
      "Outcomes of similar preventive support",
      "The length of the hearing",
      "The order of speakers",
    ],
  ],
  [
    "Economics",
    "A quieter commute",
    "A city reduced off-peak bus fares while keeping peak fares unchanged. Off-peak ridership rose. The operator suggested that commuters had shifted their journeys away from rush hour. However, total ridership also grew, and the city had no records linking individual trips across periods. Some of the new passengers might previously have walked or stayed home.",
    ["Which fares fell?", "Off-peak fares", "All peak fares", "Every fare"],
    [
      "What remains uncertain?",
      "Where additional riders came from",
      "Whether off-peak ridership rose",
      "Whether fares changed",
    ],
    [
      "What could attract new riders?",
      "A lower price for off-peak travel",
      "A new peak surcharge",
      "Fewer buses by design",
    ],
    [
      "What evidence is missing?",
      "Linked trip histories",
      "The new fare",
      "The time of day",
    ],
    [
      "How could the claim be tested?",
      "Survey riders about previous journeys",
      "Count off-peak riders only",
      "Assume totals are fixed",
    ],
  ],
  [
    "Financial markets",
    "Liquidity and price",
    "Two assets had similar expected cash flows. One traded frequently, while the other rarely attracted a buyer. A fund that might need cash at short notice valued the frequently traded asset more highly. This difference could reflect the cost of selling quickly. A price comparison alone could not establish whether liquidity explained the entire gap, because the assets might also differ in risk.",
    [
      "Which asset did the fund value more?",
      "The frequently traded one",
      "The rarely traded one",
      "Both equally",
    ],
    [
      "What did the fund anticipate?",
      "A possible need for cash",
      "Guaranteed higher returns",
      "Fixed future prices",
    ],
    [
      "Why might liquidity matter?",
      "It can reduce urgent sale costs",
      "It removes all risks",
      "It increases every cash flow",
    ],
    [
      "What alternative explanation remains?",
      "Different underlying risk",
      "Identical trading frequency",
      "A stated cash-flow guarantee",
    ],
    [
      "What comparison would help?",
      "Match assets on risk and cash flow",
      "Compare price alone",
      "Ignore trading frequency",
    ],
  ],
  [
    "Systems thinking",
    "A delayed response",
    "A reservoir manager increased water releases when the downstream gauge rose above its target. Engineers noticed that each release took several hours to reach the gauge and raised the downstream level further. The policy could amplify a disturbance. The engineers proposed reducing releases when the gauge was high and accounting for water already travelling downstream.",
    [
      "What did releases do downstream?",
      "Raise the water level",
      "Lower the water level",
      "Change the target",
    ],
    [
      "How did the original rule behave?",
      "It reinforced a rise",
      "It removed all delays",
      "It stabilised every disturbance",
    ],
    [
      "Why consider water in transit?",
      "Current readings omit delayed effects",
      "The gauge measures only rainfall",
      "Releases act immediately",
    ],
    [
      "Which factor limits a quick evaluation?",
      "The delay before an effect appears",
      "The absence of a target",
      "The absence of water",
    ],
    [
      "What change fits the evidence?",
      "Reduce releases when the gauge is high",
      "Increase releases after every rise",
      "Remove all measurement",
    ],
  ],
  [
    "Technology",
    "A model in a new setting",
    "A speech recogniser performed well on recordings made in a quiet office. At a railway station its accuracy declined. The station recordings differed both in background noise and in the accents of the speakers. Engineers proposed testing the same speakers in quiet and noisy settings before deciding which component of the system to revise.",
    [
      "Where did accuracy decline?",
      "At the station",
      "In the quiet office",
      "In every recording",
    ],
    [
      "What does the comparison establish?",
      "Performance differed across settings",
      "Noise alone caused every error",
      "Accents never matter",
    ],
    [
      "Why reuse the same speakers?",
      "To hold speaker differences constant",
      "To remove every source of error",
      "To guarantee perfect accuracy",
    ],
    [
      "What confounds the original comparison?",
      "Noise and accent changed together",
      "The office was quiet",
      "The task involved speech",
    ],
    [
      "Which test isolates noise?",
      "Add station noise to the same recordings",
      "Change speakers and equipment together",
      "Test only quiet speech",
    ],
  ],
  [
    "History",
    "Reading a town ledger",
    "A surviving ledger listed grain deliveries to a town storehouse during one winter. Deliveries fell sharply in February. One historian interpreted this as evidence of a poor harvest. Another noted that a new road could have diverted trade to a private warehouse. The ledger described one destination. It contained no direct record of regional production or private sales.",
    [
      "What did the ledger record?",
      "Deliveries to a town storehouse",
      "All regional harvests",
      "Every private sale",
    ],
    [
      "What do fewer deliveries establish?",
      "Less grain reached that storehouse",
      "All grain production fell",
      "The new road failed",
    ],
    [
      "How could a road affect the ledger?",
      "It could redirect trade elsewhere",
      "It would erase earlier entries",
      "It would measure harvests",
    ],
    [
      "What limits the source?",
      "It covers one destination",
      "It includes winter months",
      "It records dates",
    ],
    [
      "Which source could distinguish explanations?",
      "Independent harvest and private trade records",
      "Another copy of the same ledger",
      "A list of storehouse staff",
    ],
  ],
  [
    "Consciousness studies",
    "Reports and experience",
    "In a visual experiment, participants sometimes reported seeing a faint pattern and sometimes denied seeing it. On some denied trials they still guessed its location above chance. Researchers separated the location decision from the visibility report. The result described a difference between two measures. It did not by itself settle whether the participants had a weak experience or used information without awareness.",
    [
      "What did participants guess?",
      "The pattern’s location",
      "The experiment’s duration",
      "The next participant",
    ],
    [
      "Which measures differed?",
      "Location decisions and visibility reports",
      "Two unrelated sounds",
      "Age and experience",
    ],
    [
      "Why separate the responses?",
      "They address different aspects of perception",
      "They guarantee truthful reports",
      "They remove all uncertainty",
    ],
    [
      "What remains unresolved?",
      "The nature of experience on denied trials",
      "Whether a question was asked",
      "Whether patterns were faint",
    ],
    [
      "Which follow-up adds information?",
      "Collect graded visibility and confidence ratings",
      "Assume each denial means certainty",
      "Remove the location task",
    ],
  ],
  [
    "Science",
    "Measuring a cooling curve",
    "Students measured how two cups of water cooled. One cup had a lid and the other did not. The covered cup remained warmer after ten minutes. Its starting temperature was also higher. The students recognised that final temperatures alone could not isolate the effect of the lid. They planned a new trial with matched initial temperatures, equal water volumes and repeated measurements.",
    [
      "Which cup stayed warmer?",
      "The covered cup",
      "The uncovered cup",
      "Neither cup",
    ],
    [
      "What weakens the comparison?",
      "Unequal starting temperatures",
      "The use of water",
      "The ten-minute interval alone",
    ],
    [
      "Why match initial conditions?",
      "To isolate the effect of the lid",
      "To guarantee identical results",
      "To stop all cooling",
    ],
    [
      "What conclusion is premature?",
      "The lid caused the entire final difference",
      "The cups had different starts",
      "A temperature was measured",
    ],
    [
      "Which design improves the test?",
      "Match volumes and starting temperatures",
      "Change cup size and volume together",
      "Observe only the warmer cup",
    ],
  ],
];
export const groups = {
  ...categories,
  Animals: {
    Mammals:
      "cat dog horse cow sheep goat pig bear tiger lion wolf fox rabbit deer whale dolphin bat mouse rat camel elephant otter zebra panda monkey giraffe seal squirrel koala moose elk donkey hedgehog raccoon leopard cheetah",
    Birds:
      "eagle hawk owl robin crow duck goose swan parrot hen chicken eagle finch penguin sparrow pigeon flamingo",
    Aquatic:
      "shark trout salmon tuna carp eel ray crab lobster octopus squid jellyfish seahorse",
    Other:
      "snake lizard turtle frog toad newt bee ant spider moth gecko crocodile alligator",
  },
  Foods: {
    Fruit:
      "apple pear orange peach plum grape cherry kiwi mango melon lime lemon banana papaya pineapple strawberry blueberry raspberry watermelon apricot fig",
    Vegetables:
      "carrot pea bean tomato potato spinach onion garlic kale broccoli cabbage pepper cucumber pumpkin",
    Grains: "rice bread wheat oat oats corn barley rye pasta noodle quinoa",
    Other:
      "milk egg cheese butter yogurt tofu fish chicken lentil honey beef pork lamb",
  },
  Transport: {
    Land: "car bus taxi train bike bicycle motorcycle truck van tram scooter subway lorry carriage",
    Water: "boat canoe kayak ferry ship yacht raft submarine",
    Air: "plane airplane helicopter glider balloon jet airship",
  },
};
export const glossary = [
  [
    "sequence",
    "ordered series",
    "a set of events or actions in a particular order",
    "disorder",
    "Both groups learned the same sequence.",
    "dizi",
  ],
  [
    "retrieval",
    "recall",
    "bringing learned information back to mind",
    "forgetting",
    "Retrieval required remembering the route.",
    "geri çağırma",
  ],
  [
    "prevention",
    "anticipatory protection",
    "action taken before a problem develops",
    "neglect",
    "Prevention may reduce later hardship.",
    "önleme",
  ],
  [
    "ridership",
    "passenger use",
    "the number of trips people make on a transport system",
    "disuse",
    "Off-peak ridership rose after the fare change.",
    "yolcu sayısı",
  ],
  [
    "liquidity",
    "ease of sale",
    "the ease of selling an asset quickly with little price impact",
    "illiquidity",
    "The fund valued liquidity when cash needs were uncertain.",
    "likidite",
  ],
  [
    "disturbance",
    "disruption",
    "a change that moves a system away from its prior state",
    "stability",
    "The delayed response amplified a disturbance.",
    "bozulma",
  ],
  [
    "isolate",
    "separate",
    "to distinguish the effect of a single factor",
    "combine",
    "Reusing recordings helps isolate the effect of noise.",
    "ayırt etmek",
  ],
  [
    "ledger",
    "account book",
    "a record of transactions",
    "unrecorded exchange",
    "The ledger listed deliveries to one storehouse.",
    "kayıt defteri",
  ],
  [
    "visibility",
    "perceptibility",
    "the extent to which a person reports seeing a stimulus",
    "invisibility",
    "Participants rated the visibility of the faint pattern.",
    "görünürlük",
  ],
  [
    "initial",
    "starting",
    "present at the beginning of a process",
    "final",
    "The cups had different initial temperatures.",
    "başlangıçtaki",
  ],
];
export const compression = [
  [
    "Spacing may help learning of the practised sequence.",
    "The next-day test used the practised movements.",
  ],
  [
    "Recalling a route may support later navigation.",
    "The groups had equal initial exposure.",
  ],
  [
    "A rule focused on urgency may overlook prevention.",
    "The intervention could reduce later hardship.",
  ],
  [
    "Ridership totals alone cannot identify displaced trips.",
    "No records linked individual journeys.",
  ],
  [
    "Liquidity could explain some of the price difference.",
    "The assets could also differ in risk.",
  ],
  [
    "Delayed positive feedback can amplify level changes.",
    "Releases take time to reach the gauge.",
  ],
  [
    "Testing matched speakers can separate noise from accent effects.",
    "Noise and accents varied together.",
  ],
  [
    "One ledger cannot establish regional production.",
    "Grain could have reached another warehouse.",
  ],
  [
    "Visibility reports and location decisions capture different information.",
    "Some denied trials had above-chance location responses.",
  ],
  [
    "Unequal initial conditions weaken a causal comparison.",
    "The covered cup started warmer.",
  ],
];
export function reviewPool(deck) {
  const bank = [...vocab, ...glossary, ...glassWords];
  return [
    ...bank
      .filter((w) => deck[w[0]] && deck[w[0]].due <= Date.now())
      .sort((a, b) => deck[a[0]].due - deck[b[0]].due),
    ...bank.filter((w) => !deck[w[0]]),
  ];
}

// Curated semantic associations; one anchor per entry.
export const semanticBank = [
  [
    "Orbit",
    "Celestial motion",
    "Falling price level",
    "Structured records",
    "Astronomy"
  ],
  [
    "Nebula",
    "Interstellar cloud",
    "Opposite meaning",
    "Magnitude and direction",
    "Astronomy"
  ],
  [
    "Pulsar",
    "Rotating neutron star",
    "Understanding feelings",
    "Communication rules",
    "Astronomy"
  ],
  [
    "Eclipse",
    "Obscured light",
    "Import duty",
    "Ordered arrangement",
    "Astronomy"
  ],
  [
    "Comet",
    "Icy nucleus",
    "Sentence structure",
    "Packet forwarding",
    "Astronomy"
  ],
  [
    "Galaxy",
    "Stellar system",
    "Response suppression",
    "Three sides",
    "Astronomy"
  ],
  [
    "Telescope",
    "Magnification",
    "Price discrepancy",
    "Protected data",
    "Astronomy"
  ],
  [
    "Solstice",
    "Seasonal turning point",
    "Conventional expression",
    "Two positive divisors",
    "Astronomy"
  ],
  [
    "Asteroid",
    "Rocky space body",
    "Reduced response",
    "Temporary storage",
    "Astronomy"
  ],
  [
    "Parallax",
    "Apparent displacement",
    "Ease of trading",
    "Rate of change",
    "Astronomy"
  ],
  [
    "Capillary",
    "Blood vessel",
    "Similar meaning",
    "Accumulated quantity",
    "Biology"
  ],
  [
    "Neuron",
    "Nerve cell",
    "Learned response reduction",
    "Starting assumption",
    "Biology"
  ],
  [
    "Mitochondrion",
    "Cellular energy",
    "Deposited particles",
    "Middle value",
    "Biology"
  ],
  [
    "Ribosome",
    "Protein synthesis",
    "Same sound",
    "Excellence of character",
    "Biology"
  ],
  [
    "Photosynthesis",
    "Light energy",
    "Increased behaviour",
    "Inverse exponent",
    "Biology"
  ],
  [
    "Antibody",
    "Immune defence",
    "Silicate mineral",
    "Theory of knowledge",
    "Biology"
  ],
  [
    "Enzyme",
    "Biological catalyst",
    "Word origin",
    "Circle width",
    "Biology"
  ],
  [
    "Osmosis",
    "Water movement",
    "Conflicting beliefs",
    "Moral principles",
    "Biology"
  ],
  [
    "Alveolus",
    "Gas exchange",
    "Molten rock",
    "Fraction bottom",
    "Biology"
  ],
  [
    "Myelin",
    "Nerve insulation",
    "Noun modifier",
    "Generalisation from cases",
    "Biology"
  ],
  [
    "Violin",
    "Bowed strings",
    "Thinking about thinking",
    "Apparent contradiction",
    "Music"
  ],
  [
    "Metronome",
    "Steady beat",
    "Material removal",
    "Organic decomposition",
    "Music"
  ],
  [
    "Chord",
    "Simultaneous notes",
    "Network traffic filtering",
    "Questioning certainty",
    "Music"
  ],
  [
    "Crescendo",
    "Increasing loudness",
    "Prior exposure",
    "Seasonal movement",
    "Music"
  ],
  [
    "Octave",
    "Pitch interval",
    "Earth layer",
    "Purpose or ends",
    "Music"
  ],
  [
    "Timbre",
    "Tone quality",
    "Communication rules",
    "Pollen transfer",
    "Music"
  ],
  [
    "Fugue",
    "Contrapuntal composition",
    "Memory retrieval",
    "Nature of being",
    "Music"
  ],
  [
    "Tempo",
    "Musical speed",
    "Seismic recording",
    "Close biological association",
    "Music"
  ],
  [
    "Arpeggio",
    "Broken chord",
    "Code translation",
    "Logical implication",
    "Music"
  ],
  [
    "Cadence",
    "Harmonic closure",
    "Repetitive thinking",
    "Variety of life",
    "Music"
  ],
  [
    "Inflation",
    "Rising price level",
    "Preserved organism",
    "Living environment",
    "Economics"
  ],
  [
    "Liquidity",
    "Ease of trading",
    "Temporary storage",
    "Condition identification",
    "Economics"
  ],
  [
    "Deflation",
    "Falling price level",
    "Rate of change",
    "Ecological role",
    "Economics"
  ],
  [
    "Monopoly",
    "Single seller",
    "Rock fracture",
    "High blood pressure",
    "Economics"
  ],
  [
    "Subsidy",
    "Financial support",
    "Picture element",
    "Drainage area",
    "Economics"
  ],
  [
    "Tariff",
    "Import duty",
    "Middle value",
    "Pain relief",
    "Economics"
  ],
  [
    "Elasticity",
    "Responsiveness to price",
    "Cave ceiling deposit",
    "Prey capture",
    "Economics"
  ],
  [
    "Diversification",
    "Risk spreading",
    "Packet forwarding",
    "Broken bone",
    "Economics"
  ],
  [
    "Arbitrage",
    "Price discrepancy",
    "Three sides",
    "Community change",
    "Economics"
  ],
  [
    "Collateral",
    "Loan security",
    "Volcanic rock",
    "Immune preparation",
    "Economics"
  ],
  [
    "Verb",
    "Action or state",
    "Ordered procedure",
    "Expected outcome",
    "Language"
  ],
  [
    "Adjective",
    "Noun modifier",
    "Fraction bottom",
    "Magnification",
    "Language"
  ],
  [
    "Synonym",
    "Similar meaning",
    "Generalisation from cases",
    "Low haemoglobin",
    "Language"
  ],
  [
    "Antonym",
    "Opposite meaning",
    "Structured records",
    "Rocky space body",
    "Language"
  ],
  [
    "Metaphor",
    "Figurative comparison",
    "Magnitude and direction",
    "Blood glucose regulation",
    "Language"
  ],
  [
    "Homophone",
    "Same sound",
    "Questioning certainty",
    "Celestial motion",
    "Language"
  ],
  [
    "Syntax",
    "Sentence structure",
    "Signal detection",
    "Microbial reduction",
    "Language"
  ],
  [
    "Phoneme",
    "Distinctive sound unit",
    "Inverse exponent",
    "Rotating neutron star",
    "Language"
  ],
  [
    "Etymology",
    "Word origin",
    "Theory of knowledge",
    "Wound closure",
    "Language"
  ],
  [
    "Idiom",
    "Conventional expression",
    "Protected data",
    "Icy nucleus",
    "Language"
  ],
  [
    "Habituation",
    "Reduced response",
    "Two positive divisors",
    "Stellar system",
    "Psychology"
  ],
  [
    "Rumination",
    "Repetitive thinking",
    "Logical implication",
    "Biological catalyst",
    "Psychology"
  ],
  [
    "Metacognition",
    "Thinking about thinking",
    "Variety of life",
    "Seasonal turning point",
    "Psychology"
  ],
  [
    "Extinction",
    "Learned response reduction",
    "Accumulated quantity",
    "Gas exchange",
    "Psychology"
  ],
  [
    "Empathy",
    "Understanding feelings",
    "Starting assumption",
    "Apparent displacement",
    "Psychology"
  ],
  [
    "Priming",
    "Prior exposure",
    "Ecological role",
    "Blood vessel",
    "Psychology"
  ],
  [
    "Reinforcement",
    "Increased behaviour",
    "Ordered arrangement",
    "Interstellar cloud",
    "Psychology"
  ],
  [
    "Inhibition",
    "Response suppression",
    "Purpose or ends",
    "Cellular energy",
    "Psychology"
  ],
  [
    "Recall",
    "Memory retrieval",
    "Pollen transfer",
    "Obscured light",
    "Psychology"
  ],
  [
    "Cognitive dissonance",
    "Conflicting beliefs",
    "Circle width",
    "Light energy",
    "Psychology"
  ],
  [
    "Magma",
    "Molten rock",
    "Moral principles",
    "Immune defence",
    "Geology"
  ],
  [
    "Basalt",
    "Volcanic rock",
    "Community change",
    "Contrapuntal composition",
    "Geology"
  ],
  [
    "Fossil",
    "Preserved organism",
    "Immune preparation",
    "Water movement",
    "Geology"
  ],
  [
    "Erosion",
    "Material removal",
    "Apparent contradiction",
    "Broken chord",
    "Geology"
  ],
  [
    "Sediment",
    "Deposited particles",
    "Organic decomposition",
    "Nerve insulation",
    "Geology"
  ],
  [
    "Fault",
    "Rock fracture",
    "Low haemoglobin",
    "Bowed strings",
    "Geology"
  ],
  [
    "Mantle",
    "Earth layer",
    "Excellence of character",
    "Nerve cell",
    "Geology"
  ],
  [
    "Quartz",
    "Silicate mineral",
    "Drainage area",
    "Simultaneous notes",
    "Geology"
  ],
  [
    "Stalactite",
    "Cave ceiling deposit",
    "Pain relief",
    "Protein synthesis",
    "Geology"
  ],
  [
    "Seismograph",
    "Seismic recording",
    "Nature of being",
    "Pitch interval",
    "Geology"
  ],
  [
    "Compiler",
    "Code translation",
    "Close biological association",
    "Tone quality",
    "Technology"
  ],
  [
    "Encryption",
    "Protected data",
    "Wound closure",
    "Responsiveness to price",
    "Technology"
  ],
  [
    "Algorithm",
    "Ordered procedure",
    "Icy nucleus",
    "Musical speed",
    "Technology"
  ],
  [
    "Cache",
    "Temporary storage",
    "Living environment",
    "Price discrepancy",
    "Technology"
  ],
  [
    "Firewall",
    "Network traffic filtering",
    "Condition identification",
    "Harmonic closure",
    "Technology"
  ],
  [
    "Database",
    "Structured records",
    "Seasonal turning point",
    "Rising price level",
    "Technology"
  ],
  [
    "Pixel",
    "Picture element",
    "Seasonal movement",
    "Steady beat",
    "Technology"
  ],
  [
    "Protocol",
    "Communication rules",
    "Blood glucose regulation",
    "Falling price level",
    "Technology"
  ],
  [
    "Sensor",
    "Signal detection",
    "Celestial motion",
    "Increasing loudness",
    "Technology"
  ],
  [
    "Router",
    "Packet forwarding",
    "Prey capture",
    "Financial support",
    "Technology"
  ],
  [
    "Triangle",
    "Three sides",
    "Broken bone",
    "Import duty",
    "Mathematics"
  ],
  [
    "Diameter",
    "Circle width",
    "Obscured light",
    "Sentence structure",
    "Mathematics"
  ],
  [
    "Prime",
    "Two positive divisors",
    "Light energy",
    "Risk spreading",
    "Mathematics"
  ],
  [
    "Denominator",
    "Fraction bottom",
    "Expected outcome",
    "Word origin",
    "Mathematics"
  ],
  [
    "Derivative",
    "Rate of change",
    "Magnification",
    "Loan security",
    "Mathematics"
  ],
  [
    "Integral",
    "Accumulated quantity",
    "Water movement",
    "Action or state",
    "Mathematics"
  ],
  [
    "Vector",
    "Magnitude and direction",
    "High blood pressure",
    "Ease of trading",
    "Mathematics"
  ],
  [
    "Median",
    "Middle value",
    "Apparent displacement",
    "Similar meaning",
    "Mathematics"
  ],
  [
    "Permutation",
    "Ordered arrangement",
    "Blood vessel",
    "Single seller",
    "Mathematics"
  ],
  [
    "Logarithm",
    "Inverse exponent",
    "Microbial reduction",
    "Figurative comparison",
    "Mathematics"
  ],
  [
    "Epistemology",
    "Theory of knowledge",
    "Rotating neutron star",
    "Same sound",
    "Philosophy"
  ],
  [
    "Ontology",
    "Nature of being",
    "Protein synthesis",
    "Increased behaviour",
    "Philosophy"
  ],
  [
    "Ethics",
    "Moral principles",
    "Pitch interval",
    "Distinctive sound unit",
    "Philosophy"
  ],
  [
    "Deduction",
    "Logical implication",
    "Stellar system",
    "Memory retrieval",
    "Philosophy"
  ],
  [
    "Induction",
    "Generalisation from cases",
    "Biological catalyst",
    "Conventional expression",
    "Philosophy"
  ],
  [
    "Paradox",
    "Apparent contradiction",
    "Musical speed",
    "Reduced response",
    "Philosophy"
  ],
  [
    "Axiom",
    "Starting assumption",
    "Rocky space body",
    "Noun modifier",
    "Philosophy"
  ],
  [
    "Scepticism",
    "Questioning certainty",
    "Nerve insulation",
    "Thinking about thinking",
    "Philosophy"
  ],
  [
    "Virtue",
    "Excellence of character",
    "Bowed strings",
    "Opposite meaning",
    "Philosophy"
  ],
  [
    "Teleology",
    "Purpose or ends",
    "Interstellar cloud",
    "Understanding feelings",
    "Philosophy"
  ],
  [
    "Pollination",
    "Pollen transfer",
    "Cellular energy",
    "Prior exposure",
    "Ecology"
  ],
  [
    "Predator",
    "Prey capture",
    "Increasing loudness",
    "Earth layer",
    "Ecology"
  ],
  [
    "Symbiosis",
    "Close biological association",
    "Financial support",
    "Response suppression",
    "Ecology"
  ],
  [
    "Succession",
    "Community change",
    "Immune defence",
    "Cave ceiling deposit",
    "Ecology"
  ],
  [
    "Biodiversity",
    "Variety of life",
    "Contrapuntal composition",
    "Conflicting beliefs",
    "Ecology"
  ],
  [
    "Habitat",
    "Living environment",
    "Risk spreading",
    "Molten rock",
    "Ecology"
  ],
  [
    "Composting",
    "Organic decomposition",
    "Gas exchange",
    "Repetitive thinking",
    "Ecology"
  ],
  [
    "Niche",
    "Ecological role",
    "Harmonic closure",
    "Preserved organism",
    "Ecology"
  ],
  [
    "Migration",
    "Seasonal movement",
    "Rising price level",
    "Learned response reduction",
    "Ecology"
  ],
  [
    "Watershed",
    "Drainage area",
    "Nerve cell",
    "Deposited particles",
    "Ecology"
  ],
  [
    "Analgesic",
    "Pain relief",
    "Simultaneous notes",
    "Rock fracture",
    "Medicine"
  ],
  [
    "Antiseptic",
    "Microbial reduction",
    "Single seller",
    "Picture element",
    "Medicine"
  ],
  [
    "Fracture",
    "Broken bone",
    "Figurative comparison",
    "Silicate mineral",
    "Medicine"
  ],
  [
    "Suture",
    "Wound closure",
    "Tone quality",
    "Signal detection",
    "Medicine"
  ],
  [
    "Vaccine",
    "Immune preparation",
    "Responsiveness to price",
    "Seismic recording",
    "Medicine"
  ],
  [
    "Prognosis",
    "Expected outcome",
    "Distinctive sound unit",
    "Code translation",
    "Medicine"
  ],
  [
    "Diagnosis",
    "Condition identification",
    "Broken chord",
    "Volcanic rock",
    "Medicine"
  ],
  [
    "Anaemia",
    "Low haemoglobin",
    "Loan security",
    "Ordered procedure",
    "Medicine"
  ],
  [
    "Hypertension",
    "High blood pressure",
    "Action or state",
    "Material removal",
    "Medicine"
  ],
  [
    "Insulin",
    "Blood glucose regulation",
    "Steady beat",
    "Network traffic filtering",
    "Medicine"
  ]
];
