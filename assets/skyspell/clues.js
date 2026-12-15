// Five-letter flight contracts. Each answer has a path on the board.
export const clues = Object.fromEntries(`SAILS|Canvas wings of a ship
CROWN|A monarch wears it
TIDES|They rise and fall with the moon
SHORE|Where land meets water
STORM|Thunder and lightning
PEARL|A treasure inside an oyster
WINDS|They fill a ship’s sails
WAVES|They break on the beach
REEFS|Coral gardens under water
CLOUD|It floats and carries rain
OCEAN|A vast body of salt water
RIVER|It flows toward the sea
FLEET|Ships sailing together
NORTH|The direction a compass points
SOUTH|The opposite of north
CABIN|A room aboard a ship
CHAOS|Complete disorder
NIGHT|When stars come out
BRAVE|Showing courage
FLAME|A tongue of fire
SMOKE|It rises from a fire
BLAZE|A large, fierce fire
SHELL|A snail’s portable home
GLASS|A window is made of it
HEART|It beats inside your chest
ANGEL|A heavenly messenger
GHOST|A spirit that haunts
GIANT|A towering fairy-tale figure
TOWER|A tall, narrow building
CLOCK|A face that tells time
SWORD|A knight’s long blade
STONE|A small piece of rock
TRAIL|A path through the woods
LIGHT|It travels faster than sound
SOUND|What your ears detect
MUSIC|Melody and rhythm
NOTES|Symbols on sheet music
BREAD|A loaf from the oven
HONEY|Made by bees
APPLE|A fruit with a core
LEMON|A sour yellow fruit
OLIVE|A fruit pressed for oil
GRAPE|A fruit that grows in bunches
FLOUR|Ground grain for baking
WHEAT|A grain used for bread
GREEN|Blue mixed with yellow
WHITE|The colour of fresh snow
BLACK|The colour of coal
AMBER|Golden fossil resin
BLOOM|A flower opening
PLANT|A seed grows into one
EARTH|Our home planet
SPACE|The realm beyond our atmosphere
ORBIT|A planet’s path around a star
SOLAR|Powered by the sun
LUNAR|Relating to the moon
STARS|Lights in the night sky
COMET|An icy visitor with a tail
DREAM|A story during sleep
SLEEP|What you do at night
STEAM|Water turned into vapour
FROST|Ice crystals on a window
WATER|It freezes into ice
OASIS|Water in the desert
SANDS|Grains that form dunes
MARSH|A grassy wetland
ISLES|Small islands
COAST|Land along the sea
LAKES|Bodies of water surrounded by land
TREES|A forest is full of them
TIGER|A striped big cat
EAGLE|A bird with hooked beak and talons
ROBIN|A small red-breasted bird
HORSE|A rider sits on it
WHALE|A giant ocean mammal
SHARK|A fish with rows of teeth
WINGS|What birds flap
SCALE|A fish has many of these
SNAKE|A reptile without legs
CAMEL|A desert animal with humps
ZEBRA|A relative of the horse with stripes
CRANE|A bird or a lifting machine
MOUSE|A tiny rodent
MAGIC|A wizard’s craft
SPELL|Words a wizard casts
SPEAK|Use your voice
WRITE|Put words on paper
PAPER|What a book’s pages are made of
STORY|A tale with a plot
RHYME|Words that end with the same sound
VERSE|A section of a poem
LEARN|Gain new knowledge
TEACH|Help someone learn
THINK|Use your mind
BRAIN|The organ of thought
SMILE|A happy expression
LAUGH|What a good joke makes you do
DANCE|Move to the rhythm
PRIZE|A reward for winning
QUEST|A journey in search of something
ROUTE|The path to a destination
TRAIN|It travels on rails
WHEEL|A round part that turns
ARROW|A sign that points the way
SPEED|Distance divided by time
FLASH|A sudden burst of light
FLARE|A bright signal in the sky
GLIDE|Fly without flapping
SPARK|A tiny fiery particle
SHINE|Give off light
RISES|Moves upwards
DRIFT|Move with the current
PILOT|A person who flies a plane
VAULT|A secure room for treasure
CHEST|A pirate’s treasure box
COINS|Round pieces of money
TRADE|Exchange goods
GLOBE|A model of the world
MAPLE|A tree tapped for syrup
FIELD|An open stretch of land
GATES|Entrances in a wall
DRUMS|Instruments you strike
HELMS|Steering stations on ships`.split("\n").map(line=>line.split("|")));
