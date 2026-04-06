export const ALL_CARDS = [

  // ─── JUAN ───────────────────────────────────────────────────────────────────

  {
    id: 'juan_webmd',
    character: 'juan',
    title: 'WebMD Emergency',
    text: 'Juan announces he has "acute anxiety disorder" after 3 minutes on Google. He\'s spiraling and getting loud.',
    choices: [
      { text: 'Tell him to relax', suspicion: -5,  feedback: 'He takes a deep breath. Crisis averted. Probably.' },
      { text: 'Snacks fix everything', suspicion: -10, feedback: 'Chips cure all illness. Juan agrees 100%.' },
      { text: 'Ignore him', suspicion: +15, feedback: 'He gets VERY loud about his symptoms. Bad move.' },
    ],
  },

  {
    id: 'juan_noise',
    character: 'juan',
    title: 'What Was That?!',
    text: 'Juan heard a noise from Tonino\'s room and is frozen, wide-eyed, about to scream.',
    choices: [
      { text: 'Calm him down', suspicion: -5,  feedback: 'Probably just the pipes. Probably.' },
      { text: 'Investigate together', suspicion: +10, feedback: 'You both make MORE noise going to check. Classic.' },
      { text: 'Let him freak out', suspicion: +20, feedback: 'Juan\'s scream wakes up the whole building.' },
    ],
  },

  {
    id: 'juan_smoke',
    character: 'juan',
    title: 'Suspicious Nostrils',
    text: 'Juan thinks the room smells like smoke and is about to loudly mention it — with Tonino just down the corridor.',
    choices: [
      { text: 'Open a window fast', suspicion: -5,  feedback: 'Fresh air. No evidence. Nice save.' },
      { text: 'It\'s just incense', suspicion: +5,  feedback: 'He half-believes you. Tonino glances over.' },
      { text: 'Panic with him', suspicion: +20, feedback: 'Two people panicking is definitely worse than one.' },
    ],
  },

  {
    id: 'juan_moan',
    character: 'juan',
    title: 'The Noise Report',
    text: 'Juan is moaning about the noise level. Ironically, his moaning is the loudest sound in the room right now.',
    choices: [
      { text: 'Lower the volume', suspicion: -5,  feedback: 'Vibe drops. Suspicion drops. Acceptable trade.' },
      { text: 'Tell him to shush', suspicion:  0,  feedback: 'He shushes. Then quietly moans about being shushed.' },
      { text: 'Tell him to go home', suspicion: +10, feedback: 'He gets emotional. Very audibly.' },
    ],
  },

  // ─── NICK ────────────────────────────────────────────────────────────────────

  {
    id: 'nick_leaving',
    character: 'nick',
    title: 'Exit Strategy',
    text: 'Nick has been texting someone for 20 minutes and is slowly edging toward the front door with his jacket.',
    choices: [
      { text: 'Block the door', suspicion:  0,  feedback: 'He sighs deeply. He stays. He\'s not happy.' },
      { text: 'Let him go', suspicion: +15, feedback: 'Vibe dies the moment Nick leaves. Tonino notices the quiet.' },
      { text: 'Offer him food', suspicion: -5,  feedback: 'Nick stays for pizza. Still texts her though.' },
    ],
  },

  {
    id: 'nick_hustle',
    character: 'nick',
    title: 'The Hustle Never Sleeps',
    text: 'Nick is trying to sell Ale\'s belt to Gabri for €40. The negotiation is getting loud.',
    choices: [
      { text: 'Shut the sale down', suspicion: -5,  feedback: 'You get your belt back. Nick is disappointed.' },
      { text: 'Let them deal', suspicion: +10, feedback: 'Deal complete. Tonino hears numbers being yelled.' },
      { text: 'Take a 25% cut', suspicion: +5,  feedback: 'You pocket €10. Probably not worth it.' },
    ],
  },

  {
    id: 'nick_music',
    character: 'nick',
    title: 'Volume Check',
    text: 'Nick turned the music way up without asking. It\'s very loud. Tonino\'s bedroom door just creaked open slightly.',
    choices: [
      { text: 'Turn it down NOW', suspicion: -10, feedback: 'Crisis defused. Nick sulks but whatever.' },
      { text: 'Headphones on him', suspicion: -5,  feedback: 'Elegant solution. He vibes privately.' },
      { text: 'Dance through it', suspicion: +15, feedback: 'Everyone dances. Including Tonino, coming to investigate.' },
    ],
  },

  {
    id: 'nick_shoes',
    character: 'nick',
    title: 'Sneaker Exhibition',
    text: 'Nick is flexing his new Jordan 1s and has made everyone stand up to look at them. Loudly.',
    choices: [
      { text: 'Admire them quickly', suspicion:  0,  feedback: 'Yes they\'re nice. OK. Sit down everyone.' },
      { text: 'Tell him to chill', suspicion: +5,  feedback: 'He\'s offended. Loudly offended.' },
      { text: 'Ask the resale value', suspicion: -5,  feedback: 'Nick drops to a whisper to explain the market. Smart.' },
    ],
  },

  // ─── GABRI ───────────────────────────────────────────────────────────────────

  {
    id: 'gabri_encounter',
    character: 'gabri',
    title: 'Danger Zone',
    text: 'Gabri spots Tonino in the corridor and his eyes light up. He\'s about to go full communist-debate mode.',
    choices: [
      { text: 'INTERCEPT GABRI', suspicion: -10, feedback: 'You physically redirect him. Narrow escape.' },
      { text: 'Distract Tonino first', suspicion: -5,  feedback: 'You start a chat about football. Gabri deflated.' },
      { text: 'Watch the chaos', suspicion: +25, feedback: 'They argue for 15 minutes. The whole house wakes up.' },
    ],
  },

  {
    id: 'gabri_bonus',
    character: 'gabri',
    title: 'Year-End Bonus Season',
    text: 'Gabri is telling everyone exactly how much his bonus was. Number. By. Number. Very loud.',
    choices: [
      { text: 'Laugh along', suspicion: +5,  feedback: 'Everyone laughs at a volume that carries down the hall.' },
      { text: 'Tell him to whisper', suspicion: -5,  feedback: 'He whispers. Still too loud but better.' },
      { text: 'Change the subject', suspicion: -10, feedback: 'Topic switched. Gabri still smug but quiet.' },
    ],
  },

  {
    id: 'gabri_debate',
    character: 'gabri',
    title: 'The Debate Has Started',
    text: 'TOO LATE. Gabri and Tonino are already arguing about communism in the corridor. This is very bad.',
    choices: [
      { text: 'Drag Gabri back', suspicion: +5,  feedback: 'You pull him away. Tonino is now very awake.' },
      { text: 'Offer Tonino food', suspicion: -5,  feedback: 'Tonino goes to the kitchen. Temporarily.' },
      { text: 'Record it secretly', suspicion: +15, feedback: 'You film. They go longer. Worth it though, honestly.' },
    ],
  },

  // ─── TONINO ──────────────────────────────────────────────────────────────────

  {
    id: 'tonino_sniff',
    character: 'tonino',
    title: 'Tonino Is Sniffing',
    text: 'Tonino has left his room and is slowly walking the corridor. Sniffing. Looking around. He knows something.',
    choices: [
      { text: 'Act completely normal', suspicion: +5,  feedback: 'You\'re sweating. He notices you\'re sweating.' },
      { text: 'Offer him food', suspicion: -15, feedback: 'Distracted by cheese. The old man loves cheese.' },
      { text: 'Hide everything NOW', suspicion: -5,  feedback: 'Sprint. Stash. Breathe. You made it.' },
    ],
  },

  {
    id: 'tonino_kitchen',
    character: 'tonino',
    title: 'Kitchen Bound',
    text: 'Tonino is heading to the kitchen and will walk straight past everyone. You have about 10 seconds.',
    choices: [
      { text: 'Act natural — phones out', suspicion:  0,  feedback: 'Everyone buries their face in a screen. It works.' },
      { text: 'Small talk — his blog', suspicion: -10, feedback: 'You ask about communism. He loves this. 20 minute detour.' },
      { text: 'Panic-clean the table', suspicion: +10, feedback: 'You knock three things over. He sees everything.' },
    ],
  },

  {
    id: 'tonino_knock',
    character: 'tonino',
    title: 'KNOCK KNOCK',
    text: 'Three slow knocks on the door. Tonino\'s voice from the hallway: "Tutto bene?" Everyone is frozen.',
    choices: [
      { text: '"All good, studying!"', suspicion: -10, feedback: 'He somehow accepts this. None of you are students.' },
      { text: 'Open the door a crack', suspicion: +5,  feedback: 'He squints. He suspects. He retreats — for now.' },
      { text: 'Pretend to be asleep', suspicion: +15, feedback: 'Six people "asleep" at midnight. He\'s not buying it.' },
    ],
  },

  {
    id: 'tonino_stare',
    character: 'tonino',
    title: 'The Stare',
    text: 'Tonino is standing in the doorway saying absolutely nothing. Just staring. For a very long time.',
    choices: [
      { text: 'Stare back calmly', suspicion: -5,  feedback: 'Bold move. Surprisingly it works. He nods and leaves.' },
      { text: 'Offer him a seat', suspicion: +10, feedback: 'He actually sits down for a while. Extremely tense.' },
      { text: 'Look guilty instantly', suspicion: +20, feedback: 'Your face says everything. He knows.' },
    ],
  },

  // ─── ALE / EVENTS ────────────────────────────────────────────────────────────

  {
    id: 'ale_balcony',
    character: 'ale',
    title: 'The Balcony Calls',
    text: 'The balcony is right there. The joint is ready. The vibe is perfect. But Tonino\'s window is wide open.',
    choices: [
      { text: 'Risk it obviously', suspicion: +15, feedback: 'Bad wind direction. Smell drifts straight in. Classic.' },
      { text: 'Wait for a safer moment', suspicion: -5,  feedback: 'Patience. You\'re wise. The vibe holds.' },
      { text: 'Send Juan as lookout', suspicion: +5,  feedback: 'Juan immediately panics and cancels the whole thing.' },
    ],
  },

  {
    id: 'ale_veronica',
    character: 'ale',
    title: 'Doorbell at Midnight',
    text: 'The doorbell rings. It\'s Veronica. She\'s early, late, or both. The chaos is at peak level.',
    choices: [
      { text: 'Let her in quietly', suspicion: -5,  feedback: 'She whispers. She\'s clearly done this before.' },
      { text: 'Tell her to come back', suspicion: +5,  feedback: 'She\'s not pleased. Loud disagreement through the intercom.' },
      { text: 'Pretend nobody\'s home', suspicion: +10, feedback: 'She texts you immediately. Then rings again. And again.' },
    ],
  },

  {
    id: 'ale_pizza',
    character: 'ale',
    title: '3 Pizzas at 1AM',
    text: 'Someone (Nick) ordered three large pizzas without telling anyone. The driver is calling loudly from outside.',
    choices: [
      { text: 'Rush down and pay', suspicion: -5,  feedback: 'Fast, quiet, efficient. The pizza is incredible.' },
      { text: 'Ignore it (it\'ll stop)', suspicion: +10, feedback: 'It doesn\'t stop. Tonino\'s bedroom light turns on.' },
      { text: 'Make Juan answer', suspicion: +5,  feedback: 'Juan panics at the intercom. Multiple attempts. Comedy.' },
    ],
  },

  {
    id: 'ale_munchies',
    character: 'ale',
    title: 'The Munchies Hit',
    text: 'The entire group suddenly needs food RIGHT NOW. All five of them are heading toward the kitchen at once.',
    choices: [
      { text: 'One person goes only', suspicion: -5,  feedback: 'Strategic. Single agent. Mission accomplished.' },
      { text: 'All of you, quietly', suspicion: +10, feedback: '"Quietly" is not in this group\'s vocabulary.' },
      { text: 'Order delivery instead', suspicion: +5,  feedback: 'Smart — but the doorbell thing happens again.' },
    ],
  },

  {
    id: 'ale_delivery',
    character: 'ale',
    title: 'Late Night Delivery',
    text: 'Delivery driver: 5 minutes away. Driver is already calling. Tonino just left his room to get water.',
    choices: [
      { text: 'Sprint to the door', suspicion: +5,  feedback: 'You collide with Tonino in the corridor. Both stunned.' },
      { text: 'Cancel the order', suspicion:  0,  feedback: 'Responsible. Everyone is now very, very hungry.' },
      { text: 'Let Gabri handle it', suspicion: +10, feedback: 'Gabri answers and somehow starts a debate with the driver.' },
    ],
  },

];
