// Spaces separate answers, underscores join phrases and slashes group aliases.
const birds = `eagle hawk owl robin crow duck goose/geese swan parrot hen chicken rooster finch penguin sparrow
    pigeon flamingo pelican toucan hummingbird puffin wren bluebird blackbird kingfisher crane
    heron egret stork albatross turkey emu ostrich cassowary kiwi quail peacock peahen peafowl
    pheasant falcon kestrel osprey kite vulture condor buzzard raven magpie jay blue_jay
    seagull/gull dove parakeet budgie/budgerigar canary cockatoo cockatiel macaw ibis swallow
    swift woodpecker cuckoo nightingale warbler starling mockingbird cardinal thrush sandpiper
    cormorant loon mallard grouse lapwing partridge duckling chick snowy_owl barn_owl bald_eagle
    golden_eagle red_cardinal roadrunner hornbill king_penguin blue_tit great_tit goldfinch
    wagtail hoopoe woodcock gannet tern petrel waxwing`;
const fruit = `apple pear orange peach plum grape cherry kiwi/kiwifruit mango melon lime lemon banana papaya
    pineapple strawberry blueberry raspberry watermelon apricot fig blackberry coconut avocado
    nectarine pomegranate tangerine mandarin clementine kumquat guava lychee/litchi passion_fruit
    dragon_fruit grapefruit star_fruit durian jackfruit persimmon cranberry gooseberry currant
    blackcurrant date mulberry olive pomelo cantaloupe/cantaloup honeydew/honeydew_melon tamarind
    plantain quince prune raisin sultana acai elderberry boysenberry blood_orange satsuma
    rambutan mangosteen cherimoya guanabana/soursop limequat plumcot loganberry yuzu
    berry prickly_pear tomato`;
const vegetables = `carrot pea bean tomato potato spinach onion garlic kale broccoli cabbage pepper cucumber pumpkin
    courgette/zucchini aubergine/eggplant bell_pepper capsicum squash mushroom lettuce corn/maize
    celery leek cauliflower radish ginger sweet_potato yam beet/beetroot turnip parsnip
    asparagus artichoke chili/chilli fennel chard okra shallot watercress
    brussels_sprout/brussel_sprout scallion/spring_onion green_bean green_pea snap_pea bean_sprout
    lentil chickpea soybean/soya_bean avocado bok_choy radicchio endive green_onion rhubarb
    jalapeno rocket/arugula sweetcorn red_onion red_pepper parsley gourd rutabaga swede lima_bean
    kidney_bean black_bean pinto_bean collard_greens broccoli_rabe snow_pea`;

export const categories = {
  Animals: `${birds} cat kitten dog puppy horse pony cow calf bull ox/oxen sheep ram goat pig boar bear tiger
    lion wolf/wolves fox rabbit bunny hare deer whale dolphin bat mouse/mice rat camel elephant
    otter zebra panda monkey giraffe seal squirrel koala/koala_bear moose elk donkey hedgehog
    raccoon leopard cheetah shark trout salmon tuna carp eel ray crab lobster octopus/octopi squid
    jellyfish seahorse snake lizard turtle tortoise frog toad newt bee ant spider moth gecko
    crocodile alligator dinosaur fish human/person/people ape chimpanzee/chimp gorilla orangutan lemur baboon
    kangaroo wallaby possum opossum wombat platypus echidna buffalo bison rhinoceros/rhino
    hippopotamus/hippo panther jaguar lynx bobcat cougar/puma/mountain_lion polar_bear black_bear
    grizzly/grizzly_bear brown_bear sloth hyena meerkat badger mongoose weasel ferret hamster
    chinchilla guinea_pig gerbil shrew mole chipmunk beaver skunk armadillo prairie_dog groundhog
    muskox gazelle antelope impala wildebeest yak llama alpaca reindeer caribou stag fawn lamb kid
    piglet mule foal walrus sea_lion sea_otter orca/killer_whale beluga blue_whale narwhal manatee
    porpoise stingray manta_ray clownfish swordfish pufferfish goldfish cod anchovy sardine
    mackerel herring haddock bass catfish angelfish sea_turtle starfish shrimp prawn clam mussel
    oyster scallop snail slug tarantula scorpion centipede millipede worm earthworm leech
    butterfly caterpillar dragonfly firefly grasshopper cricket beetle ladybug/ladybird mosquito
    fly wasp hornet cockroach termite aardvark anteater capybara dingo coyote jackal chameleon
    iguana cobra python viper boa rattlesnake salamander axolotl komodo_dragon red_panda wild_boar
    snow_leopard mountain_goat bumblebee flea tick mantis praying_mantis dachshund poodle corgi
    labrador golden_retriever husky bulldog beagle dalmatian chihuahua pug terrier german_shepherd
    siamese tabby tapir okapi aardwolf pangolin hyrax jaguarundi ocelot wildcat
    ponyfish chinook roe_deer red_fox arctic_fox`,
  Foods: `${fruit} ${vegetables} rice bread wheat oat barley rye pasta noodle quinoa milk egg
    cheese butter yogurt/yoghurt tofu fish chicken honey beef pork lamb meat seafood shrimp
    prawn salmon tuna turkey steak ham bacon sausage salami duck veal crab lobster pizza
    burger/hamburger cheeseburger hot_dog sandwich salad soup stew sauce curry pie cake cookie
    biscuit chocolate ice_cream pancake waffle jam nut peanut almond cashew walnut pistachio
    popcorn cereal toast bagel muffin donut/doughnut croissant pastry pudding flour sugar salt
    spice oil ketchup mustard mayonnaise/mayo vinegar cream ice breadstick baguette bun
    roll tortilla taco nacho burrito dumpling spaghetti lasagna/lasagne macaroni ravioli pesto
    risotto sushi sashimi ramen udon kebab falafel hummus pita/pitta chips fries/french_fries
    crisp candy sweets jelly marshmallow brownie cupcake cheesecake omelette/omelet meatball
    porridge oatmeal granola muesli coffee tea water juice wine soda lemonade beer
    smoothie milkshake hot_chocolate masala biryani naan chapati dosa dal/dahl roti samosa
    macaroon macaron tart caramel syrup cinnamon nutmeg vanilla basil mint thyme
    coriander/cilantro pepperoni parmesan cheddar mozzarella brie goat_cheese cream_cheese ricotta
    feta couscous bulgur roast croquette schnitzel gravy roast_beef roast_chicken fried_chicken
    fried_rice chicken_nugget nugget pretzel cracker shortbread pepperoni_pizza meatloaf
    mashed_potato fish_and_chips fish_finger peanut_butter olive_oil baklava borek manti simit
    dolma kofte pide shawarma gyro focaccia paella gnocchi bruschetta gazpacho chowder broth miso
    tempeh seitan sesame sunflower_seed`,
  Transport: `car bus taxi/cab train bike/bicycle motorcycle/motorbike truck van tram subway/metro scooter lorry
    carriage boat canoe kayak ferry ship yacht raft submarine plane/airplane/aeroplane helicopter
    glider balloon/hot_air_balloon jet airship rocket spaceship shuttle space_shuttle hovercraft
    hoverboard skateboard roller_skate rollerblades tricycle unicycle moped limousine/limo
    minibus double_decker school_bus ambulance fire_engine/fire_truck police_car jeep suv sedan
    convertible minivan pickup/pickup_truck tractor trailer wagon trolley trolleybus coach caravan
    camper campervan cable_car monorail railway locomotive freight_train bullet_train underground
    rickshaw tuk_tuk segway horse camel sleigh sled/sledge snowmobile gondola rowboat speedboat
    sailboat motorboat jet_ski dinghy catamaran barge cruise_ship tanker cargo_ship seaplane
    hang_glider paraglider parachute drone blimp zeppelin spacecraft light_rail electric_car
    electric_bike/e_bike walking foot wheelchair speed_train race_car
    train_car tow_truck dump_truck semi_truck hover_train aircraft airliner private_jet
    vanpool motor_car motor_scooter chariot ox_cart cart horse_and_cart buggy
    barrow funicular longboard ferry_boat cruise_liner steamboat steamship warship
    water_taxi watercraft surfboard`,
  Birds: birds,
  Fruits: fruit,
  Vegetables: vegetables,
  Colours: `red yellow blue green purple violet orange black white pink brown grey/gray cyan magenta gold
    silver bronze copper ivory pearl cream beige tan teal indigo turquoise maroon olive
    navy/navy_blue lime lavender lilac mauve burgundy ochre/ocher coral peach mint azure aqua
    aquamarine crimson scarlet rose ruby sapphire emerald mustard lemon amber sand mocha chocolate
    plum apricot salmon cherry khaki fuchsia charcoal jade sky_blue baby_blue light_blue dark_blue
    light_green dark_green sea_green forest_green royal_blue hot_pink light_pink pale_pink
    vermilion/vermillion orchid taupe champagne cobalt cobalt_blue terracotta raspberry chestnut
    periwinkle cerulean ebony saffron midnight_blue stone denim petrol wine rose_gold off_white
    cinnamon rust caramel coffee tangerine`,
  Clothing: `shirt t_shirt/tee top blouse sweatshirt jumper sweater hoodie jacket coat jeans trousers pants
    shorts skirt dress sock shoe boot sandal sneaker trainer heel hat cap beanie glove scarf belt
    tie suit tuxedo/tux uniform underwear bra vest nightgown gown robe dressing_gown tights leggings
    swimsuit bikini cardigan blazer overcoat raincoat tank_top polo polo_shirt waistcoat bow_tie
    tracksuit jumpsuit onesie boxers briefs underpants pyjamas/pajamas slipper flip_flop
    mitten stocking kilt sari kimono shawl overall dungarees apron poncho parka windbreaker
    joggers sweatpants pullover high_heels miniskirt turtleneck tunic bodysuit cape
    crop_top suit_jacket headband helmet balaclava hijab turban veil bandana loafers pumps
    cufflink singlet romper bathing_suit puffer_jacket mask corset ballet_flats glasses sunglasses`,
  Sports: `football/soccer american_football basketball baseball tennis table_tennis/ping_pong rugby golf
    swimming running cycling biking volleyball cricket hockey ice_hockey field_hockey badminton
    boxing wrestling karate judo gymnastics skiing skating snowboarding surfing sailing diving
    archery rowing fencing handball squash netball polo water_polo softball athletics
    track_and_field triathlon marathon sprinting sprint high_jump long_jump racing car_racing
    motorsport motocross formula_one motor_racing horse_racing riding equestrian canoeing kayaking
    climbing rock_climbing weightlifting powerlifting bodybuilding yoga kickboxing taekwondo
    martial_arts mma lacrosse curling ice_skating figure_skating speed_skating skateboarding darts
    bowling pool billiards snooker chess esports padel pickleball sumo windsurfing kitesurfing
    cross_country beach_volleyball mountain_biking bobsleigh luge ski_jumping biathlon crossfit`,
  "Body parts": `head nose eye mouth ear tongue cheek lip chin forehead face jaw tooth/teeth hair beard arm wrist
    elbow hand finger thumb nail fingernail shoulder neck chest back spine belly stomach waist hip
    leg knee ankle foot/feet toe toenail skin brain heart lung bone liver kidney skull intestine
    gut pancreas bladder spleen muscle blood throat palm heel shin calf thigh knuckle eyebrow
    eyelash pupil iris retina nostril rib tendon ligament armpit navel belly_button shoulder_blade
    collarbone pelvis ear_lobe abdomen bicep tricep vein artery nerve cartilage sole joint
    gum gumline fist jawbone temple tailbone cheekbone torso forearm hamstring kneecap
    index_finger pinky ring_finger`,
  Instruments: `guitar violin piano drum flute trumpet cello harp saxophone/sax clarinet bass bass_guitar viola
    trombone tuba oboe bassoon recorder organ harmonica banjo ukulele/ukelele accordion keyboard
    synthesiser/synthesizer/synth triangle tambourine xylophone marimba mandolin gong cymbal bell
    bagpipe lute lyre sitar oud didgeridoo double_bass french_horn horn piccolo electric_guitar
    acoustic_guitar grand_piano drum_kit bongo conga maraca castanet timpani harmonium harpsichord
    glockenspiel pan_flute snare_drum bugle cowbell vibraphone fiddle bass_drum percussion
    woodwind cornet theremin melodica tabla`,
  Jobs: `doctor nurse teacher engineer lawyer police_officer/policeman/policewoman/cop firefighter/fireman
    chef cook dentist pilot driver taxi_driver bus_driver waiter waitress actor actress plumber
    electrician programmer developer designer scientist writer artist musician farmer builder
    carpenter accountant architect manager banker judge surgeon cashier singer tailor soldier
    baker painter photographer cleaner mechanic barber hairdresser journalist author librarian
    shopkeeper vet/veterinarian pharmacist therapist psychologist psychiatrist receptionist
    secretary assistant director editor professor lecturer coach trainer athlete dancer paramedic
    sailor politician president astronaut police officer postman/mailman guard security_guard
    reporter translator bartender barista mason roofer welder model ceo businessman businesswoman
    poet footballer explorer diver comedian magician software_engineer web_developer
    graphic_designer delivery_driver gardener florist butcher chemist biologist physicist
    detective optician midwife nanny babysitter entrepreneur steward flight_attendant
    civil_engineer salesman janitor hair_stylist counsellor/counselor consultant analyst
    jeweller/jeweler`,
  Countries: `afghanistan albania algeria andorra angola antigua_and_barbuda argentina armenia australia austria
    azerbaijan bahamas bahrain bangladesh barbados belarus belgium belize benin bhutan bolivia
    bosnia/bosnia_and_herzegovina botswana brazil brunei bulgaria burkina_faso burundi cambodia
    cameroon canada cape_verde/cabo_verde central_african_republic chad chile china colombia
    comoros congo costa_rica croatia cuba cyprus czechia/czech_republic denmark djibouti dominica
    dominican_republic drc/democratic_republic_of_the_congo ecuador egypt el_salvador
    equatorial_guinea eritrea estonia eswatini/swaziland ethiopia fiji finland france gabon gambia
    georgia germany ghana greece grenada guatemala guinea guinea_bissau guyana haiti honduras
    hungary iceland india indonesia iran iraq ireland israel italy ivory_coast/cote_d'ivoire
    jamaica japan jordan kazakhstan kenya kiribati kuwait kyrgyzstan laos latvia lebanon lesotho
    liberia libya liechtenstein lithuania luxembourg madagascar malawi malaysia maldives mali
    malta marshall_islands mauritania mauritius mexico micronesia moldova monaco mongolia
    montenegro morocco mozambique myanmar/burma namibia nauru nepal netherlands/holland
    new_zealand nicaragua niger nigeria north_korea north_macedonia norway oman pakistan palau
    palestine panama papua_new_guinea paraguay peru philippines poland portugal qatar romania
    russia rwanda saint_kitts_and_nevis saint_lucia saint_vincent_and_the_grenadines samoa
    san_marino sao_tome_and_principe saudi_arabia senegal serbia seychelles sierra_leone singapore
    slovakia slovenia solomon_islands somalia south_africa south_korea south_sudan spain sri_lanka
    sudan suriname sweden switzerland syria taiwan tajikistan tanzania thailand
    timor_leste/east_timor togo tonga trinidad_and_tobago tunisia turkey/turkiye turkmenistan
    tuvalu uganda ukraine united_arab_emirates/uae united_kingdom/uk/britain/great_britain
    united_states/united_states_of_america/usa/us uruguay uzbekistan vanuatu vatican_city/vatican
    venezuela vietnam yemen zambia zimbabwe england scotland wales northern_ireland kosovo`
};
