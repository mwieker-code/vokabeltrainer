# Erzeugt year6/grammar/possessives/data.js und year6/grammar/relative-clauses/data.js
# (Aufgaben und Erklaerungen). Aufruf: python3 tools/grammatik-inhalte.py
import json, os
ROOT = os.path.join(os.path.dirname(__file__), '..')

def gruppe(gid, title, rule, example, items, hint_default=''):
    out = []
    for n, it in enumerate(items):
        prompt, answers, hint = it[0], it[1], (it[2] if len(it) > 2 else hint_default)
        out.append({'id': gid + '-' + str(n), 'prompt': prompt, 'answers': answers if isinstance(answers, list) else [answers], 'hint': hint})
    return {'id': gid, 'title': title, 'rule': rule, 'example': example, 'items': out}

def satz(prompt_satz, wort, hinweis):
    """Lueckensatz: Antwort = Wort oder ganzer Satz"""
    return (prompt_satz, [wort, prompt_satz.split(': ', 1)[1].replace('___', wort)], hinweis)

# ------------------------------------------------------------------ POSSESSIVES
D = 'Complete with a possessive determiner: '
H_DET = {'I': 'I → my', 'you': 'you → your', 'he': 'he → his', 'she': 'she → her', 'it': 'it → its (ohne Apostroph!)',
         'we': 'we → our', 'they': 'they → their'}
det = [
    satz(D + 'Liam is looking for ___ phone.', 'his', 'Liam ist ein Junge: he → his.'),
    satz(D + 'I can\'t find ___ trainers.', 'my', H_DET['I']),
    satz(D + 'Sophie, is this ___ jacket?', 'your', 'Du sprichst Sophie an: you → your.'),
    satz(D + 'Grandma loves ___ garden.', 'her', 'Grandma ist eine Frau: she → her.'),
    satz(D + 'The cat is sleeping in ___ basket.', 'its', H_DET['it']),
    satz(D + 'We often visit ___ cousins in Leeds.', 'our', H_DET['we']),
    satz(D + 'The twins have got ___ own room.', 'their', 'The twins = they → their.'),
    satz(D + 'Mr Patel parks ___ car in front of the school.', 'his', 'Mr Patel ist ein Mann: he → his.'),
    satz(D + 'Children, please open ___ books at page 12.', 'your', 'Du sprichst mehrere Kinder an: you → your.'),
    satz(D + 'The dog wags ___ tail when it is happy.', 'its', H_DET['it']),
    satz(D + 'Amira and I did ___ homework together.', 'our', 'Amira and I = we → our.'),
    satz(D + 'My parents sold ___ old bikes.', 'their', 'My parents = they → their.'),
    satz(D + 'Ella can\'t come because ___ brother is ill.', 'her', 'Ella ist ein Mädchen: she → her.'),
    satz(D + 'I\'m sorry, I forgot ___ PE kit again.', 'my', H_DET['I']),
    satz(D + 'Ben and Noah, where are ___ coats?', 'your', 'Du sprichst Ben und Noah an: you → your.'),
    satz(D + 'The school is proud of ___ new library.', 'its', 'The school = it → its.'),
]
P = 'Replace the words in brackets with a possessive pronoun: '
pron = [
    (P + 'Is this your ruler? – Yes, it\'s (my ruler).', ['mine', "Yes, it's mine."], 'my ruler → mine'),
    (P + 'That isn\'t my bag. It\'s (your bag).', ['yours', "It's yours."], 'your bag → yours'),
    (P + 'Whose pen is this? – It\'s (Tom\'s pen).', ['his', "It's his."], 'Tom = he: his pen → his'),
    (P + 'This scarf isn\'t mine. It\'s (Lucy\'s scarf).', ['hers', "It's hers."], 'Lucy = she: her scarf → hers'),
    (P + 'The red house on the corner is (our house).', ['ours', 'The red house on the corner is ours.'], 'our house → ours'),
    (P + 'These aren\'t our tickets. They\'re (their tickets).', ['theirs', "They're theirs."], 'their tickets → theirs'),
    (P + 'Sorry, I took your umbrella. I thought it was (my umbrella).', ['mine', 'I thought it was mine.'], 'my umbrella → mine'),
    (P + 'Are these (your shoes), Mia?', ['yours', 'Are these yours, Mia?'], 'your shoes → yours'),
    (P + 'The idea wasn\'t mine. It was (Jack\'s idea).', ['his', 'It was his.'], 'Jack = he: his idea → his'),
    (P + 'Can I use your phone? (My phone) is broken.', ['Mine', 'Mine is broken.'], 'my phone → mine'),
    (P + 'We\'ve got the same bikes. (Your bike) is blue, (my bike) is green.', ['Yours is blue, mine is green.', 'yours mine'], 'your bike → yours, my bike → mine'),
    (P + 'Is that the Millers\' dog? – Yes, it\'s (their dog).', ['theirs', "Yes, it's theirs."], 'their dog → theirs'),
    (P + 'Ask Sara. The blue folder is (Sara\'s folder).', ['hers', 'The blue folder is hers.'], 'Sara = she: her folder → hers'),
    (P + 'Your garden is bigger than (our garden).', ['ours', 'Your garden is bigger than ours.'], 'our garden → ours'),
    (P + 'This is my cap, not (your cap).', ['yours', 'This is my cap, not yours.'], 'your cap → yours'),
    (P + 'My sister\'s room is tidy, but (my room) is a mess.', ['mine', 'but mine is a mess.'], 'my room → mine'),
]
S = 'Write the possessive form with ’s or s’: '
sform = [
    (S + 'the bike of Emma', "Emma's bike", 'Eine Person: ’s anhängen.'),
    (S + 'the house of my uncle', "my uncle's house", 'Eine Person: ’s anhängen.'),
    (S + 'the bedroom of my brother', "my brother's bedroom", 'Eine Person: ’s anhängen.'),
    (S + 'the ball of the dog', "the dog's ball", 'Ein Tier: ’s anhängen.'),
    (S + 'the car of Mr Jones', ["Mr Jones's car", "Mr Jones' car"], 'Bei Namen auf -s geht ’s oder nur ’.'),
    (S + 'the rooms of the girls', "the girls' rooms", 'Plural auf -s: nur den Apostroph anhängen.'),
    (S + 'the toys of my cats', "my cats' toys", 'Plural auf -s: nur den Apostroph anhängen.'),
    (S + 'the garden of our neighbours', "our neighbours' garden", 'Plural auf -s: nur den Apostroph anhängen.'),
    (S + 'the classroom of the students', "the students' classroom", 'Plural auf -s: nur den Apostroph anhängen.'),
    (S + 'the playground of the children', "the children's playground", 'children ist ein unregelmäßiger Plural ohne -s: ’s anhängen.'),
    (S + 'the shoes of the women', "the women's shoes", 'women ist ein unregelmäßiger Plural ohne -s: ’s anhängen.'),
    (S + 'the hats of the men', "the men's hats", 'men ist ein unregelmäßiger Plural ohne -s: ’s anhängen.'),
    (S + 'the parents of Ava and Jake (they are brother and sister)', "Ava and Jake's parents", 'Gemeinsame Eltern: ’s nur einmal, am Ende.'),
    (S + 'the bikes of Ali and Finn (each has his own bike)', "Ali's and Finn's bikes", 'Jeder hat sein eigenes: ’s bei beiden Namen.'),
    (S + 'the birthday of my best friend', "my best friend's birthday", 'Eine Person: ’s anhängen.'),
    (S + 'the house of the Smiths', "the Smiths' house", 'Die Familie Smith = Plural auf -s: nur den Apostroph.'),
]
O = 'Write it the natural way (’s or of): '
ofform = [
    (O + 'the name of my teacher', "my teacher's name", 'Bei Personen: ’s.'),
    (O + 'the colour of the car', 'the colour of the car', 'Bei Dingen: of bleibt.'),
    (O + 'the end of the film', 'the end of the film', 'Bei Dingen: of bleibt.'),
    (O + 'the mother of Tim', "Tim's mother", 'Bei Personen: ’s.'),
    (O + 'the door of the kitchen', 'the door of the kitchen', 'Bei Dingen: of bleibt.'),
    (O + 'the friends of my sister', "my sister's friends", 'Bei Personen: ’s.'),
    (O + 'the top of the mountain', 'the top of the mountain', 'Bei Dingen: of bleibt.'),
    (O + 'the bowl of the cat', "the cat's bowl", 'Bei Tieren meist ’s.'),
    (O + 'the size of the room', 'the size of the room', 'Bei Dingen: of bleibt.'),
    (O + 'the toys of the babies', "the babies' toys", 'Personen im Plural auf -s: nur der Apostroph.'),
    (O + 'the name of the street', 'the name of the street', 'Bei Dingen: of bleibt.'),
    (O + 'the bag of my dad', "my dad's bag", 'Bei Personen: ’s.'),
    (O + 'the windows of the school', 'the windows of the school', 'Bei Dingen: of bleibt.'),
    (O + 'the coach of the team', "the team's coach", 'Eine Gruppe von Menschen (team) bekommt meist ’s.'),
    (O + 'the beginning of the story', 'the beginning of the story', 'Bei Dingen: of bleibt.'),
    (O + 'the books of the pupils', "the pupils' books", 'Personen im Plural auf -s: nur der Apostroph.'),
]
A = 'Add apostrophes where necessary: '
apo = [
    (A + 'I like your dog. Whats its name?', "I like your dog. What's its name?", 'What is → what’s. its (sein) hat keinen Apostroph.'),
    (A + 'Its raining again.', "It's raining again.", 'It is → it’s.'),
    (A + 'The cat is in its basket.', 'The cat is in its basket.', 'its = sein/ihr: kein Apostroph. Der Satz ist richtig.'),
    (A + 'Hes my cousin.', "He's my cousin.", 'He is → he’s.'),
    (A + 'Thats not his bike, its Marys.', "That's not his bike, it's Mary's.", 'That is → that’s, it is → it’s, Mary’s = von Mary.'),
    (A + 'My sisters name is Hannah.', "My sister's name is Hannah.", 'Eine Schwester: sister’s.'),
    (A + 'The boys bedroom is upstairs. (one boy)', "The boy's bedroom is upstairs.", 'Ein Junge: boy’s.'),
    (A + 'The boys bedrooms are upstairs. (two boys)', "The boys' bedrooms are upstairs.", 'Zwei Jungen: boys’.'),
    (A + 'I love my grandparents house.', "I love my grandparents' house.", 'Plural auf -s: nur der Apostroph.'),
    (A + 'Childrens books are often funny.', "Children's books are often funny.", 'children: unregelmäßiger Plural → children’s.'),
    (A + 'Toms birthday is in May.', "Tom's birthday is in May.", 'Von Tom: Tom’s.'),
    (A + 'I have two brothers. They both play football.', 'I have two brothers. They both play football.', 'brothers ist hier nur Plural, kein Besitz. Der Satz ist richtig.'),
    (A + 'Whos that girl? Shes new.', "Who's that girl? She's new.", 'Who is → who’s, she is → she’s.'),
    (A + 'The Browns car is red.', "The Browns' car is red.", 'Die Familie Brown = Plural auf -s: nur der Apostroph.'),
    (A + 'Were going to Kates party.', "We're going to Kate's party.", 'We are → we’re, die Party von Kate → Kate’s.'),
    (A + 'The teachers room is next to ours. (all the teachers)', "The teachers' room is next to ours.", 'Alle Lehrkräfte: teachers’.'),
]
POSS = [
    gruppe('determiners', 'my, your, his …', 'Possessivbegleiter (my, your, his, her, its, our, your, their) stehen vor einem Nomen und zeigen, wem etwas gehört. Sie richten sich nach dem Besitzer: Tom → his, Anna → her, the dog → its.', 'I → my room · you → your room · he → his room · she → her room · it → its room · we → our room · they → their room', det),
    gruppe('pronouns', 'mine, yours, his …', 'Possessivpronomen (mine, yours, his, hers, ours, yours, theirs) stehen allein, ohne Nomen. Du benutzt sie, damit du ein Nomen nicht wiederholen musst. Kein Apostroph: yours, ours, theirs.', 'my cat → mine · your cat → yours · his cat → his · her cat → hers · our dog → ours · their dog → theirs', pron),
    gruppe('s-form', '’s und s’', 'Bei Personen und Tieren zeigt ’s, wem etwas gehört. Singular: ’s anhängen. Plural auf -s: nur den Apostroph anhängen. Unregelmäßiger Plural (children, women, men): ’s. Gehört etwas zwei Personen gemeinsam, steht ’s nur einmal.', "Abby's house · the dog's basket · the Blackwells' house · the children's playground · Ava and Jake's parents", sform),
    gruppe('of-form', '’s oder of?', 'Gehört etwas einer Person (oder einem Tier), benutzt du meist ’s. Gehört etwas zu einer Sache, benutzt du in der Regel die of-Fügung.', "my brother's room · the colour of your shirt · the name of the street", ofform),
    gruppe('apostrophe', 'Apostroph setzen', 'Der Apostroph zeigt Besitz (Tom’s bike) oder eine Kurzform (it’s = it is). Achtung: its (sein/ihr) und die Possessivpronomen (yours, ours, theirs) haben nie einen Apostroph. Ein einfacher Plural (two brothers) auch nicht.', "It's Tom's dog. What's its name? · My brothers' room (zwei Brüder)", apo),
]
POSS_ERKL = [
    {'titel': 'Possessive determiners – Possessivbegleiter', 'text': 'Possessivbegleiter stehen <b>vor einem Nomen</b> und zeigen an, wem etwas gehört. Sie heißen auch besitzanzeigende Begleiter.',
     'tabelle': [['I', 'my room', 'mein Zimmer'], ['you', 'your room', 'dein/Ihr Zimmer'], ['he', 'his room', 'sein Zimmer'], ['she', 'her room', 'ihr Zimmer'], ['it', 'its room', 'sein/ihr Zimmer'], ['we', 'our room', 'unser Zimmer'], ['you', 'your room', 'euer/Ihr Zimmer'], ['they', 'their room', 'ihr Zimmer']],
     'spalten': ['Personal pronoun', 'Possessive determiner', 'Deutsch'], 'merke': '<i>its</i> (sein/ihr) hat <b>keinen</b> Apostroph – <i>it’s</i> heißt <i>it is</i>.'},
    {'titel': 'Possessive pronouns – Possessivpronomen', 'text': 'Possessivpronomen stehen <b>allein, ohne Nomen</b>. Du benutzt sie, wenn du ein Nomen nicht noch einmal wiederholen willst: <i>This is my T-shirt, not <b>yours</b>.</i> (= not your T-shirt)',
     'tabelle': [['my cat', 'mine', 'meiner, meine, meins'], ['your cat', 'yours', 'deiner, deine, deins'], ['his cat', 'his', 'seiner, seine, seins'], ['her cat', 'hers', 'ihrer, ihre, ihrs'], ['our dog', 'ours', 'unserer, unsere, unseres'], ['your dog', 'yours', 'eurer, eure, eures'], ['their dog', 'theirs', 'ihrer, ihre, ihrs']],
     'spalten': ['Begleiter + Nomen', 'Pronomen', 'Deutsch'], 'merke': 'Auch hier gibt es <b>keinen</b> Apostroph: <i>yours, ours, theirs</i>.'},
    {'titel': 'The possessive form – der s-Genitiv', 'text': 'Mit <b>’s</b> zeigst du, dass etwas einer Person oder einem Tier gehört. Anders als im Deutschen steht im Englischen ein Apostroph: <i>Abby’s house</i> – Abbys Haus.',
     'tabelle': [['Singular', "Ben's bike", '’s anhängen'], ['Plural auf -s', "the girls' room", 'nur den Apostroph anhängen'], ['unregelmäßiger Plural', "the children's toys", '’s anhängen'], ['zwei Personen, gemeinsam', "Ava and Jake's parents", '’s nur einmal (Geschwister)'], ['zwei Personen, getrennt', "Ava's and Ethan's parents", '’s bei beiden']],
     'spalten': ['Fall', 'Beispiel', 'Regel'], 'merke': 'Gehört etwas zu einer <b>Sache</b>, benutzt du in der Regel die <b>of</b>-Fügung: <i>the colour of your shirt, the name of the street</i>.'},
]
# ------------------------------------------------------------------ RELATIVE CLAUSES
W = 'Complete with who or which: '
whowhich = [
    (W + 'I\'ve got a friend ___ speaks three languages.', ['who', "I've got a friend who speaks three languages."], 'a friend = eine Person → who.'),
    (W + 'This is the bus ___ goes to the station.', ['which', 'This is the bus which goes to the station.'], 'the bus = ein Ding → which.'),
    (W + 'We have a neighbour ___ plays the drums every night.', ['who', 'We have a neighbour who plays the drums every night.'], 'a neighbour = eine Person → who.'),
    (W + 'Where is the cake ___ was on the table?', ['which', 'Where is the cake which was on the table?'], 'the cake = ein Ding → which.'),
    (W + 'Mr Brown is the teacher ___ helped me with my project.', ['who', 'Mr Brown is the teacher who helped me with my project.'], 'the teacher = eine Person → who.'),
    (W + 'A giraffe is an animal ___ has a very long neck.', ['which', 'A giraffe is an animal which has a very long neck.'], 'an animal = ein Tier → which.'),
    (W + 'The girl ___ won the race is my cousin.', ['who', 'The girl who won the race is my cousin.'], 'the girl = eine Person → who.'),
    (W + 'I lost the keys ___ open the garden shed.', ['which', 'I lost the keys which open the garden shed.'], 'the keys = Dinge → which.'),
    (W + 'Do you know the man ___ lives in that house?', ['who', 'Do you know the man who lives in that house?'], 'the man = eine Person → who.'),
    (W + 'We watched a film ___ was really scary.', ['which', 'We watched a film which was really scary.'], 'a film = ein Ding → which.'),
    (W + 'People ___ do sport every day are often very fit.', ['who', 'People who do sport every day are often very fit.'], 'people = Personen → who.'),
    (W + 'Our dog loves the toys ___ squeak.', ['which', 'Our dog loves the toys which squeak.'], 'the toys = Dinge → which.'),
    (W + 'She\'s the singer ___ everybody is talking about.', ['who', "She's the singer who everybody is talking about."], 'the singer = eine Person → who.'),
    (W + 'Horses ___ live in the wild are called mustangs.', ['which', 'Horses which live in the wild are called mustangs.'], 'horses = Tiere → which.'),
    (W + 'The children ___ were late missed the bus.', ['who', 'The children who were late missed the bus.'], 'the children = Personen → who.'),
    (W + 'I want a phone ___ takes good photos.', ['which', 'I want a phone which takes good photos.'], 'a phone = ein Ding → which.'),
]
C = 'Change that to who or which: '
def aendern(s, ziel, hinweis):
    return (C + s, [s.replace(' that ', ' ' + ziel + ' ', 1)], hinweis)
that = [
    aendern('I need a bag that is big enough for all my books.', 'which', 'a bag = ein Ding → which.'),
    aendern('The boy that sits next to me is from Scotland.', 'who', 'the boy = eine Person → who.'),
    aendern('We stayed at a campsite that was close to the sea.', 'which', 'a campsite = ein Ding (Ort) → which.'),
    aendern('I saw a cat that had only one ear.', 'which', 'a cat = ein Tier → which.'),
    aendern('The woman that works in the bakery is very friendly.', 'who', 'the woman = eine Person → who.'),
    aendern('This is the song that I like best.', 'which', 'the song = ein Ding → which.'),
    aendern('Pupils that read a lot often write well.', 'who', 'pupils = Personen → who.'),
    aendern('Is this the shop that sells comics?', 'which', 'the shop = ein Ding → which.'),
    aendern('My aunt is a doctor that works at night.', 'who', 'a doctor = eine Person → who.'),
    aendern('I like stories that have a happy ending.', 'which', 'stories = Dinge → which.'),
    aendern('The players that scored got a medal.', 'who', 'the players = Personen → who.'),
    aendern('Penguins are birds that can\'t fly.', 'which', 'birds = Tiere → which.'),
    aendern('Do you know anyone that can repair bikes?', 'who', 'anyone = eine Person → who.'),
    aendern('We need a table that has six chairs.', 'which', 'a table = ein Ding → which.'),
    aendern('The girl that phoned you is in my class.', 'who', 'the girl = eine Person → who.'),
    aendern('The trainers that I bought are too small.', 'which', 'the trainers = Dinge → which.'),
]
J = 'Join the sentences with who or which: '
def verbinden(a, b, ganz, hinweis):
    return (J + a + ' ' + b, [ganz, ganz.replace(' who ', ' that ', 1).replace(' which ', ' that ', 1)], hinweis)
join = [
    verbinden("I've got a cat.", 'It sleeps all day.', "I've got a cat which sleeps all day.", 'it → which (ein Tier).'),
    verbinden('That\'s the man.', 'He sells ice cream at the beach.', "That's the man who sells ice cream at the beach.", 'he → who (eine Person).'),
    verbinden('We need the bus.', 'It goes to Main Street.', 'We need the bus which goes to Main Street.', 'it → which (ein Ding).'),
    verbinden('I know a girl.', 'She can play the violin.', 'I know a girl who can play the violin.', 'she → who (eine Person).'),
    verbinden('Put back the books.', 'They are lying on the floor.', 'Put back the books which are lying on the floor.', 'they → which (Dinge).'),
    verbinden("I didn't like the boys.", 'They laughed at us.', "I didn't like the boys who laughed at us.", 'they → who (Personen).'),
    verbinden('Look at the dog.', 'It is barking at the postman.', 'Look at the dog which is barking at the postman.', 'it → which (ein Tier).'),
    verbinden('Do you know the girl?', 'She is standing next to Paul.', 'Do you know the girl who is standing next to Paul?', 'she → who (eine Person).'),
    verbinden('We visited a castle.', 'It is 900 years old.', 'We visited a castle which is 900 years old.', 'it → which (ein Ding).'),
    verbinden('I have an uncle.', 'He lives in Canada.', 'I have an uncle who lives in Canada.', 'he → who (eine Person).'),
    verbinden('She bought a T-shirt.', 'It has a tiger on it.', 'She bought a T-shirt which has a tiger on it.', 'it → which (ein Ding).'),
    verbinden('Where are the pupils?', 'They want to join the choir.', 'Where are the pupils who want to join the choir?', 'they → who (Personen).'),
    verbinden('We found a bird.', 'It had a broken wing.', 'We found a bird which had a broken wing.', 'it → which (ein Tier).'),
    verbinden('That\'s the coach.', 'She trains our team.', "That's the coach who trains our team.", 'she → who (eine Person).'),
    verbinden('I read a book.', 'It was about dinosaurs.', 'I read a book which was about dinosaurs.', 'it → which (ein Ding).'),
    verbinden('The man is my grandpa.', 'He is wearing a red hat.', 'The man who is wearing a red hat is my grandpa.', 'he → who (eine Person). Der Relativsatz steht direkt hinter the man.'),
]
E = 'Explain the word with a relative clause: '
def erkl(wort, art, rest, hinweis):
    rel = 'who' if art == 'a person' else 'which'
    ganz = wort[0].upper() + wort[1:] + ' is ' + art + ' ' + rel + ' ' + rest + '.'
    return (E + wort + ' (' + art + ' – ' + rest + ')', [ganz, ganz.replace(' ' + rel + ' ', ' that ', 1)], hinweis)
word = [
    erkl('a dentist', 'a person', 'looks after your teeth', 'Person → who.'),
    erkl('a fridge', 'a thing', 'keeps food cold', 'Ding → which.'),
    erkl('a bee', 'an animal', 'makes honey', 'Tier → which.'),
    erkl('a pilot', 'a person', 'flies planes', 'Person → who.'),
    erkl('a ruler', 'a thing', 'helps you to draw straight lines', 'Ding → which.'),
    erkl('a snake', 'an animal', "doesn't have legs", 'Tier → which.'),
    erkl('a librarian', 'a person', 'works in a library', 'Person → who.'),
    erkl('a dictionary', 'a thing', 'helps you to understand words', 'Ding → which.'),
    erkl('a spider', 'an animal', 'has eight legs', 'Tier → which.'),
    erkl('a police officer', 'a person', 'catches thieves', 'Person → who.'),
    erkl('a thermometer', 'a thing', 'tells you how warm it is', 'Ding → which.'),
    erkl('a cow', 'an animal', 'gives us milk', 'Tier → which.'),
    erkl('a baker', 'a person', 'makes bread', 'Person → who.'),
    erkl('a key', 'a thing', 'opens a door', 'Ding → which.'),
    erkl('a teacher', 'a person', 'helps you to learn', 'Person → who.'),
    erkl('a highlighter', 'a thing', 'helps you to mark words', 'Ding → which.'),
]
R = 'Put the words in the right order: '
def ordnen(teile, ganz, hinweis):
    return (R + ' / '.join(teile), [ganz], hinweis)
order = [
    ordnen(['music', 'likes', 'I need a present for a boy who'], 'I need a present for a boy who likes music.', 'Im Relativsatz: who + Verb + Objekt (S-V-O). Nicht wie im Deutschen „der Musik mag“.'),
    ordnen(['football', 'plays', 'She is the girl who'], 'She is the girl who plays football.', 'who + Verb + Objekt.'),
    ordnen(['makes', 'its own chocolates', 'There is a little shop which'], 'There is a little shop which makes its own chocolates.', 'which + Verb + Objekt.'),
    ordnen(['the windows', 'cleans', 'The man who', 'is my uncle'], 'The man who cleans the windows is my uncle.', 'Der Relativsatz steht direkt hinter the man: who + Verb + Objekt.'),
    ordnen(['speaks', 'I have a friend who', 'Spanish'], 'I have a friend who speaks Spanish.', 'who + Verb + Objekt.'),
    ordnen(['sells', 'books', 'This is the shop which'], 'This is the shop which sells books.', 'which + Verb + Objekt.'),
    ordnen(['the guitar', 'The boy who', 'plays', 'is in my class'], 'The boy who plays the guitar is in my class.', 'who + Verb + Objekt, dann geht der Hauptsatz weiter.'),
    ordnen(['funny stories', 'writes', 'She is an author who'], 'She is an author who writes funny stories.', 'who + Verb + Objekt.'),
    ordnen(['eats', 'carrots', 'We have a rabbit which'], 'We have a rabbit which eats carrots.', 'which + Verb + Objekt.'),
]
order += [
    ordnen(['you', 'need', 'Here are the felt pens that'], 'Here are the felt pens that you need.', 'that + Subjekt + Verb: auch hier S-V-O.'),
    ordnen(['help', 'children', 'Teachers are people who'], 'Teachers are people who help children.', 'who + Verb + Objekt.'),
    ordnen(['tells', 'the time', 'A clock is a thing which'], 'A clock is a thing which tells the time.', 'which + Verb + Objekt.'),
    ordnen(['the cake', 'baked', 'The girl who', 'is my sister'], 'The girl who baked the cake is my sister.', 'who + Verb + Objekt, dann der Rest des Hauptsatzes.'),
    ordnen(['tickets', 'sells', 'Where is the machine which'], 'Where is the machine which sells tickets?', 'which + Verb + Objekt.'),
    ordnen(['I', 'like', 'The game that', 'best is DreamRace'], 'The game that I like best is DreamRace.', 'that + Subjekt + Verb (S-V-O).'),
    ordnen(['the window', 'broke', 'Who is the boy who'], 'Who is the boy who broke the window?', 'who + Verb + Objekt.'),
]
REL = [
    gruppe('who-which', 'who oder which?', 'who steht in Relativsätzen über Personen (the girl who …). which steht in Relativsätzen über Dinge und Tiere (the bus which …, the horse which …).', 'I like teachers who laugh a lot. · The shop which sells trainers is near the station.', whowhich),
    gruppe('that', 'that → who / which', 'that kannst du für Personen und Dinge verwenden. Für Personen benutzt man aber häufiger who, für Dinge und Tiere which.', 'Lucy is the girl that wants a set square. → Lucy is the girl who wants a set square.', that),
    gruppe('join', 'Sätze verbinden', 'Mit einem Relativsatz verbindest du zwei Sätze: Das Pronomen im zweiten Satz (he, she, it, they) wird zu who oder which. Der Relativsatz steht direkt hinter dem Nomen, das er beschreibt.', "I know a girl. She plays chess. → I know a girl who plays chess.", join),
    gruppe('word-for', 'What’s the word for …?', 'Relativsätze sind sehr nützlich, wenn du etwas beschreiben möchtest, wofür du das englische Wort nicht kennst: a person who …, a thing which …, an animal which …', "It's a thing which tells you how warm it is. – A thermometer!", word),
    gruppe('word-order', 'Wortstellung S-V-O', 'In englischen Relativsätzen ist die Wortstellung Subjekt – Verb – Objekt, wie in allen englischen Nebensätzen. Das ist anders als im Deutschen: … für einen Jungen, der Musik mag → … for a boy who likes music.', 'I need a present for a boy who likes music.', order),
]
REL_ERKL = [
    {'titel': 'Gebrauch', 'text': 'Mit <b>Relativsätzen</b> beschreibt man genauer, über wen oder was man spricht. Sie sind auch sehr nützlich, wenn du etwas beschreiben möchtest, wofür du das englische Wort nicht kennst.',
     'tabelle': [['Shoes for kids <b>who love sport</b>!', 'Welche Kinder? – Die, die Sport lieben.'], ['the café <b>which sells the best cakes</b>', 'Welches Café? – Das, das den besten Kuchen verkauft.'], ['It’s a thing <b>which keeps food cold</b>.', '– Oh, you mean a fridge!']],
     'spalten': ['Beispiel', 'Erklärung']},
    {'titel': 'Die Relativpronomen who, which und that', 'text': 'Welches Relativpronomen du benutzt, hängt davon ab, worüber du sprichst.',
     'tabelle': [['who', 'Personen', 'I like teachers <b>who</b> laugh a lot.'], ['which', 'Dinge und Tiere', 'The shop <b>which</b> sells trainers is near the station.'], ['that', 'Personen und Dinge', 'Here are the pens <b>that</b> you need.']],
     'spalten': ['Pronomen', 'wofür?', 'Beispiel'], 'merke': 'Für Personen benutzt man häufiger <i>who</i> als <i>that</i>.'},
    {'titel': 'Wortstellung', 'text': 'In englischen Relativsätzen ist die Wortstellung <b>S – V – O</b> (Subjekt – Verb – Objekt), wie in allen englischen Nebensätzen. Im Deutschen steht das Verb am Ende.',
     'tabelle': [['… for a boy who <b>likes</b> music.', '… für einen Jungen, der Musik <b>mag</b>.']], 'spalten': ['Englisch', 'Deutsch'],
     'merke': 'Nicht: <s>… a boy who music likes</s>.'},
]

def schreiben(ordner, gruppen, erkl):
    for g in gruppen:
        assert len(g['items']) == 16, (g['id'], len(g['items']))
    pfad = os.path.join(ROOT, 'year6/grammar', ordner, 'data.js')
    os.makedirs(os.path.dirname(pfad), exist_ok=True)
    with open(pfad, 'w', encoding='utf8') as f:
        f.write('/* Erzeugt von tools/grammatik-inhalte.py - nicht von Hand aendern. */\n')
        f.write('window.GRAMMAR_DATA = ' + json.dumps(gruppen, ensure_ascii=False, indent=1) + ';\n')
        f.write('window.GRAMMAR_ERKLAERUNG = ' + json.dumps(erkl, ensure_ascii=False, indent=1) + ';\n')
    print('geschrieben:', pfad)

schreiben('possessives', POSS, POSS_ERKL)
schreiben('relative-clauses', REL, REL_ERKL)
