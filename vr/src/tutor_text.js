// Made by text/make_text.mjs from text/tutor_en.mjs and text/tutor_ar.mjs. Do not edit here.
export const TUTOR = {
 en: {
 "intro": [
  {
   "t": "Welcome",
   "x": "Welcome to the Bioinformatika calorimetry lab. I am your tutor, and I stay with you during the whole experiment. Before every step, this window shows you what we do, and why we do it. Then the window moves to the side, and I guide you through every action."
  },
  {
   "t": "What does ITC measure?",
   "x": "When a drug binds to its target, heat is released or absorbed. ITC, isothermal titration calorimetry, measures this heat directly. The instrument has two identical cells. The reference cell holds water, and the sample cell holds the enzyme. We inject the drug in small portions, and the instrument measures the power that it needs to keep both cells at the same temperature."
  },
  {
   "t": "Our experiment today",
   "x": "Our target is an enzyme, carbonic anhydrase II. Our ligand is CBS, a small inhibitor with a sulfonamide group. One experiment answers three questions. How many inhibitor molecules bind to one enzyme? How tightly do they bind? And how much heat is released? At the end, you compare your result with a published study."
  }
 ],
 "steps": {
  "ppe": {
   "what": "We put on the gloves first, and then the safety glasses. The laboratory coat stays closed during the whole experiment.",
   "why": "The gloves protect you from the chemicals. They also protect the experiment. Your skin carries proteins, salts and enzymes that can get into the sample, and this instrument measures millionths of a calorie. The glasses protect your eyes from a splash of solvent or detergent.",
   "act": [
    [
     "Take a pair of gloves from the box.",
     "They protect you, and they keep the sample clean."
    ],
    [
     "Take the safety glasses.",
     "A single drop of solvent can injure an eye."
    ]
   ],
   "done": "You are protected now, and so is the sample. Remember: change the gloves after you touch a phone, a door handle or your face."
  },
  "plan": {
   "what": "On the computer we choose two concentrations: the enzyme in the cell, and the inhibitor in the syringe. We take 30 µM for the enzyme, and ten times more for the inhibitor.",
   "why": "The shape of the curve depends on one number, the c value. It is roughly the enzyme concentration divided by KD. Between 10 and 100, the curve has a clear S shape, and we can read all results from it. With a lower c it is flat, and with a higher c it is a sharp step. The inhibitor is more concentrated, so that the enzyme is saturated at the end.",
   "act": [
    [
     "Set the enzyme concentration to 30 µM.",
     "We expect a KD of about 1 µM. So c = 30, in the middle of the good range."
    ],
    [
     "Set the inhibitor concentration to 300 µM.",
     "Ten times the enzyme concentration fills all binding sites before the syringe is empty."
    ],
    [
     "Press Confirm plan.",
     "Look at the expected curve first. Several points must lie on its slope."
    ]
   ],
   "done": "The plan is ready. Remember: c between 10 and 100, and an inhibitor that is about ten times more concentrated than the enzyme."
  },
  "buffer": {
   "what": "We transfer 495 µL of buffer into the CBS tube. We do not take just any bottle. We take the dialysis buffer: the solution that surrounded the enzyme during the night.",
   "why": "The instrument feels every kind of heat, not only the heat of binding. If the two solutions differ a little in pH or salt, every injection releases a heat of mixing, and this heat can be larger than the heat of binding. Only the buffer that is left from the dialysis is exactly the same as the solution around the enzyme.",
   "act": [
    [
     "Pick up the large pipette, 1000 µL.",
     "We need 495 µL, and every pipette is accurate only within its own range."
    ],
    [
     "Draw 495 µL from the bottle of dialysis buffer.",
     "Fresh PBS has the same recipe, but it is never exactly the same."
    ],
    [
     "Add it to the CBS tube.",
     "This tube becomes the inhibitor solution for the injection syringe."
    ]
   ],
   "done": "Both solutions now have the same pH and the same salt. Remember: match the solutions first, because a mismatch is very hard to correct later."
  },
  "stock": {
   "what": "We add 5 µL of the CBS stock solution to the same tube. The stock is 100 times more concentrated, so after dilution we have exactly the concentration of our plan.",
   "why": "Many inhibitors do not dissolve well in water, but they dissolve very well in DMSO. So we keep a concentrated stock in pure DMSO, and dilute it 100 times. The final solution contains only 1% DMSO, and the enzyme tolerates this small amount.",
   "act": [
    [
     "Pick up the small pipette, 10 µL.",
     "5 µL is too small a volume for the large pipette."
    ],
    [
     "Draw 5 µL from the CBS stock vial.",
     "The vial stands at room temperature, because DMSO freezes at about 18 °C."
    ],
    [
     "Add it to the CBS tube.",
     "Dip the tip into the liquid, and rinse it once, so that nothing stays inside."
    ]
   ],
   "done": "The inhibitor solution is ready, and it contains 1% DMSO. Keep this number in mind. The next step depends on it."
  },
  "dmso": {
   "what": "We add 5 µL of pure DMSO to the enzyme tube on ice. Now the enzyme solution also contains 1% DMSO, exactly like the inhibitor solution.",
   "why": "When DMSO is diluted in water, it releases a very large heat. If only the syringe contains DMSO, every injection gives a large peak that has nothing to do with binding, and the real signal disappears under it. If both solutions contain the same percentage, this heat almost vanishes.",
   "act": [
    [
     "Pick up the small pipette, with a new tip.",
     "A used tip could carry inhibitor into the enzyme."
    ],
    [
     "Draw 5 µL of pure DMSO.",
     "This vial contains only the solvent, without inhibitor."
    ],
    [
     "Add it to the CA II tube, on ice.",
     "Add it slowly, and mix gently. The cold keeps the enzyme stable."
    ]
   ],
   "done": "The two solutions now match in salt and in solvent. The only difference is the enzyme in one, and the inhibitor in the other."
  },
  "a280": {
   "what": "We place 2 µL of the enzyme solution on the spectrophotometer, and measure its absorbance at 280 nm. The instrument was already set to zero with the same buffer.",
   "why": "The amino acids tryptophan and tyrosine absorb light at this wavelength. So the absorbance tells us how much protein is really in the tube. Some protein is always lost during dialysis. If the concentration is wrong by 10%, the number of binding sites, n, is wrong by 10% as well.",
   "act": [
    [
     "Pick up the small pipette.",
     "We need only 2 µL, because the enzyme is expensive."
    ],
    [
     "Draw 2 µL from the CA II tube.",
     "We measure after adding the DMSO, because this is the solution that goes into the cell."
    ],
    [
     "Place the drop on the pedestal.",
     "The drop must touch both surfaces, without an air bubble."
    ],
    [
     "Press Measure.",
     "The concentration is the absorbance divided by the extinction coefficient of the enzyme."
    ]
   ],
   "done": "Now you know the real enzyme concentration, and it agrees with the plan. Remember: measure it for every experiment, and never copy it from the label."
  },
  "spin": {
   "what": "We spin both tubes in the centrifuge for 5 minutes, at 14,000 × g. The two tubes stand exactly opposite each other.",
   "why": "Small particles and clumps of protein disturb the signal in the cell. The centrifuge presses them to the bottom of the tube, and we use the clear liquid above. The tubes must balance each other, because an unbalanced rotor shakes violently and can destroy the centrifuge.",
   "act": [
    [
     "Take the CA II tube from the ice, and place it in the rotor.",
     "Every position in the rotor has a partner on the other side."
    ],
    [
     "Place the CBS tube exactly opposite.",
     "Both tubes hold the same volume, so they balance each other."
    ],
    [
     "Close the lid.",
     "The rotor cannot start while the lid is open."
    ],
    [
     "Press Start.",
     "In 5 minutes, all particles collect at the bottom. We speed up the time here."
    ]
   ],
   "done": "The solutions are clear. Remember: take the liquid from the top, and do not touch the pellet at the bottom."
  },
  "degas": {
   "what": "We place both tubes, open, in the degasser. Then we close the lid, and switch on the vacuum for 10 minutes.",
   "why": "Cold water holds more dissolved air than warm water. Our samples come from the ice, but the cell works at 25 °C. When the solution warms up inside the cell, the air comes out as bubbles, and every bubble gives a sharp false peak in the signal.",
   "act": [
    [
     "Place the CA II tube in the degasser.",
     "The tube stays open, so that the air can leave."
    ],
    [
     "Place the CBS tube next to it.",
     "A bubble in the syringe is harmful too, because it changes the injected volume."
    ],
    [
     "Close the lid.",
     "A vacuum needs a closed chamber."
    ],
    [
     "Switch on the vacuum.",
     "Low pressure pulls out the dissolved air, like the gas that escapes when you open a fizzy drink."
    ]
   ],
   "done": "The samples are ready: matched, measured, clear, and free of air. Now we bring them to the calorimeter."
  },
  "wash": {
   "what": "We place the wash probe in the sample cell, and start the automatic wash: first with detergent, then with water, and finally with our own buffer.",
   "why": "Protein from the last experiment can stick to the wall of the cell. It can bind the inhibitor, or make the baseline drift. We finish with our own buffer, because a few drops always stay in the cell, and these drops must not change the sample.",
   "act": [
    [
     "Pick up the wash probe.",
     "It is a thin tube that brings liquid into the cell, and takes it out again."
    ],
    [
     "Place it in the sample cell.",
     "It must reach the bottom, so that the whole cell is rinsed."
    ],
    [
     "Press Wash on the screen.",
     "The detergent removes the protein, the water removes the detergent, and the buffer removes the water."
    ]
   ],
   "done": "The cell is clean, and wet with our own buffer. A clean cell is the best protection against a drifting baseline."
  },
  "ref": {
   "what": "We fill the reference cell with 300 µL of degassed water. We use the long glass syringe.",
   "why": "The calorimeter does not measure the temperature of one cell. It compares two identical cells. So the reference cell needs a liquid that warms up like the sample, but in which no reaction takes place. Water is very similar to a dilute buffer, and nothing is ever injected into it.",
   "act": [
    [
     "Pick up the long glass syringe.",
     "Its long needle reaches the bottom of the cell."
    ],
    [
     "Draw 300 µL of degassed water.",
     "The cell holds about 200 µL. The extra volume makes sure that it is completely full."
    ],
    [
     "Fill the reference cell slowly, from the bottom.",
     "The water pushes the air upwards and out."
    ]
   ],
   "done": "The reference cell is full. The water can stay in it for several days."
  },
  "cell": {
   "what": "We draw 300 µL of the enzyme, and fill the sample cell slowly, from the bottom to the top. We finish with three short bursts.",
   "why": "This is the most delicate step of the experiment. An air bubble in the cell gives false peaks, and it reduces the active volume. When we fill slowly from the bottom, the liquid pushes the air upwards. The short bursts remove the small bubbles that still stick to the wall.",
   "act": [
    [
     "Pick up the long glass syringe.",
     "It was rinsed and dried, so that no water dilutes the enzyme."
    ],
    [
     "Draw 300 µL from the CA II tube.",
     "Draw slowly. Fast suction makes foam and bubbles."
    ],
    [
     "Lower the needle into the sample cell.",
     "Touch the bottom gently, and then lift the needle by 1 mm."
    ],
    [
     "Press and hold, and fill slowly.",
     "The liquid rises from the bottom, and pushes the air out."
    ],
    [
     "Give three short bursts.",
     "Each burst knocks small bubbles off the wall."
    ]
   ],
   "done": "The cell is full, and free of bubbles. We removed the excess liquid from the top, so that the level is the same in every experiment."
  },
  "syringe": {
   "what": "We place the CBS tube under the injector, and the motor draws 40 µL into the glass syringe. Then we look for air bubbles, and remove them with purge and refill.",
   "why": "The instrument calculates the amount of inhibitor from the injected volume. Air can be compressed, but a liquid almost cannot. If there is a bubble under the plunger, the first injections only compress the bubble, and less inhibitor enters the cell. Then n and KD are wrong.",
   "act": [
    [
     "Place the CBS tube under the injector.",
     "The needle must stand deep in the liquid, so that it draws no air."
    ],
    [
     "Press Fill on the screen.",
     "The motor draws 40 µL of the inhibitor."
    ],
    [
     "Press Purge and refill, until the bubble is gone.",
     "The motor pushes all the liquid out, and draws it in again. The bubble leaves with it."
    ]
   ],
   "done": "The syringe is full, and there is no bubble. Now every injection delivers exactly the volume that the software calculates."
  },
  "insert": {
   "what": "We wipe the outside of the needle with a lint-free tissue. Then we lift the injector, and lower it into the sample cell until it is seated.",
   "why": "A drop of inhibitor on the needle would enter the cell before the first injection, and use up some of the enzyme without being measured. The needle is also the stirrer. It turns 750 times per minute. If it is bent, it touches the wall and gives a false signal.",
   "act": [
    [
     "Take a lint-free tissue.",
     "Ordinary paper leaves fibres in the cell."
    ],
    [
     "Wipe the needle, from the top to the bottom.",
     "Do not touch the opening at the end, or the tissue pulls liquid out of it."
    ],
    [
     "Pick up the injector.",
     "Hold it upright, and never lay it on the bench. The needle bends easily."
    ],
    [
     "Lower it into the sample cell.",
     "Move it straight down, until it is firmly in place."
    ]
   ],
   "done": "The injector is in place, and the calorimeter is ready to run."
  },
  "params": {
   "what": "We check the run settings on the screen. The first injection is very small, and then there are 18 injections of 2 µL each. We correct two values: the stirring speed, and the time between the injections.",
   "why": "Good stirring mixes every injection within a few seconds. Slow stirring makes the peaks broad. After each peak, the signal needs time to return to the baseline. If the next injection comes too early, the peaks overlap, and their areas are wrong.",
   "act": [
    [
     "Set the stirring speed to 750 rpm.",
     "This speed mixes well, without foam."
    ],
    [
     "Set the time between injections to 150 seconds.",
     "Every peak can return to the baseline before the next injection."
    ],
    [
     "Press Apply settings.",
     "Check the temperature too. It is 25 °C, the same as in the published study."
    ]
   ],
   "done": "The settings are good. The whole run takes a little less than 50 minutes."
  },
  "start": {
   "what": "We press Start. The instrument brings both cells to 25 °C, and the stirrer begins to turn. Then we wait until the blue line is flat.",
   "why": "The blue line shows the differential power. This is the heating power that keeps the sample cell at the same temperature as the reference cell. It is our zero line. If the line is still moving at the first injection, we cannot know the true size of the peak.",
   "act": [
    [
     "Press Start on the screen.",
     "The instrument now needs rest. Do not touch it, and do not lean on the bench."
    ],
    [
     "Wait until the signal is stable.",
     "The line rises to about 10 µcal/s, and stays there. We speed up the time here."
    ]
   ],
   "done": "The baseline is flat and quiet. Now the first injection begins."
  },
  "run": {
   "what": "The instrument works alone now, and injects the inhibitor 19 times. Watch two places: the signal on the screen, and the enlarged cell on the left, where you can see the molecules.",
   "why": "When the inhibitor binds to the enzyme, heat is released inside the sample cell. So the instrument needs less power to keep the cell warm, and the line goes down and forms a peak. The size of each peak tells us how many molecules have bound.",
   "act": [
    [
     "Follow the peaks on the screen.",
     "The first peak is small, because the first injection is very small. We will not use it later."
    ],
    [
     "Look at the enlarged cell on the left.",
     "Many enzymes carry an inhibitor now. Fewer sites are free, so fewer molecules can bind, and the peaks become smaller."
    ]
   ],
   "done": "The titration is finished. 19 injections gave us 19 peaks. Now we turn these peaks into numbers."
  },
  "integrate": {
   "what": "We set the baseline of the peaks, and then the software calculates the area of every peak.",
   "why": "The signal is a power, which means heat per second. The area of a peak is power multiplied by time, so it is the heat of that injection. We divide this heat by the amount of inhibitor that was injected, and every peak becomes one point of the binding curve.",
   "act": [
    [
     "Press Set baseline.",
     "The baseline separates the peak from the constant power of the instrument."
    ],
    [
     "Press Integrate.",
     "Every area becomes one point. Large peaks give points far below zero."
    ]
   ],
   "done": "19 peaks have become 19 points. You can already see the S shape."
  },
  "control": {
   "what": "We subtract the result of a second experiment, the control. In the control, the same inhibitor was injected into buffer, without enzyme.",
   "why": "Every injection also releases a little heat that is not binding, because the inhibitor is diluted and the liquids mix. The control measures only this part. After the subtraction, only the heat of binding is left, and the curve ends at zero.",
   "act": [
    [
     "Press Subtract control.",
     "Watch the last points move to zero. The first injection becomes an open circle, because we leave it out."
    ]
   ],
   "done": "The curve now ends at zero. What is left is only the heat of binding."
  },
  "fit": {
   "what": "We fit a mathematical model to the points. We begin with the simplest one: one kind of binding site, and all sites are identical.",
   "why": "The model turns the shape of the curve into three numbers. The position of the steep part gives n, the number of sites. The steepness gives KD, the strength of binding. The height of the curve gives ΔH, the heat of binding. A more complicated model may follow the points better, but that does not make it more correct.",
   "act": [
    [
     "Press Fit one-site model.",
     "The line must pass through the points, without a regular deviation."
    ]
   ],
   "done": "The line follows the points closely. The model explains the data, so the numbers have a meaning."
  },
  "interpret": {
   "what": "First we read the result together. Then you answer six questions, and after that you receive your report.",
   "why": "Numbers alone are not a conclusion. They must tell us something about the drug and its target: how many molecules bind, how strong the binding is, and which forces hold them together. A good scientist also asks whether the data are good enough to be trusted.",
   "act": [
    [
     "Answer the questions.",
     "After every answer, you hear a short explanation."
    ],
    [
     "Read your report.",
     "It compares your values with a published study, in which 14 laboratories took part."
    ]
   ],
   "done": "Well done. You have described how a drug binds to its target, with numbers that other scientists can check."
  },
  "cleanup": {
   "what": "We return the injector to its holder, wash the sample cell immediately, and throw the gloves into the laboratory waste.",
   "why": "Protein that dries in the cell sticks to the wall like glue, and is very hard to remove. The next experiment would then start with a dirty cell and a drifting baseline. Used gloves carry traces of everything you touched, so they never leave the laboratory.",
   "act": [
    [
     "Return the injector to its holder.",
     "There, the needle is protected from bending."
    ],
    [
     "Press Wash on the screen.",
     "We wash immediately, while the protein is still dissolved."
    ],
    [
     "Throw the gloves into the laboratory waste.",
     "Then wash your hands."
    ]
   ],
   "done": "The calorimeter is clean, and ready for the next student. Congratulations, you have completed a full ITC experiment."
  }
 },
 "more": {
  "run1": [
   "Now the peaks are large.",
   "There is a lot of free enzyme, and almost every inhibitor molecule finds an empty site. So every injection gives nearly the same heat."
  ],
  "run3": [
   "The enzyme is saturated.",
   "All sites are full, and the inhibitor that enters now has nothing to bind to. The small peaks that remain are the heat of dilution."
  ],
  "read_n": [
   "The number of sites, n",
   "n is close to 1. One inhibitor molecule binds to one enzyme molecule. A value a little below 1 is normal, because a small part of the enzyme is not active."
  ],
  "read_kd": [
   "The strength of binding, KD",
   "KD is close to 1 µM. At this concentration of free inhibitor, half of the enzyme is occupied. The smaller this number, the stronger the binding. Many good drugs reach the nanomolar range."
  ],
  "read_dh": [
   "The heat of binding, ΔH",
   "ΔH is negative, about −10 kcal/mol. Binding releases heat, because new bonds are formed. The nitrogen of the sulfonamide binds the zinc ion, and hydrogen bonds hold the inhibitor in its place."
  ],
  "read_dg": [
   "The balance, ΔG and −TΔS",
   "ΔG is the sum of the two parts. The term −TΔS is positive. So entropy works against the binding, because the inhibitor loses its freedom to move. Enthalpy drives the binding."
  ],
  "go_safety": [
   "",
   "Let us begin with safety. Follow the glowing marker on the floor."
  ],
  "go_screen": [
   "",
   "Next, we go to the control computer."
  ],
  "go_prep": [
   "",
   "Next, we go to the sample preparation bench. Follow the glowing marker on the floor."
  ],
  "go_itc": [
   "",
   "Next, we go to the calorimeter."
  ],
  "end": [
   "What you have learned",
   "You prepared two matched samples, loaded the calorimeter without bubbles, and measured the heat of every injection. Then you turned it into n, KD and ΔH. Now try the practice mode. There you work alone, and you see in your own data what every mistake does."
  ]
 }
},
 ar: {
 "intro": [
  {
   "t": "أهلًا بك",
   "x": "أهلًا بك في مختبر Bioinformatika لقياس الحرارة. أنا معلّمك في هذه التجربة، وسأرافقك خطوة بخطوة حتى النهاية. قبل كل خطوة تعرض لك هذه النافذة ماذا نفعل، ولماذا نفعله. ثم تنتقل النافذة إلى الجانب، وأرشدك في كل حركة."
  },
  {
   "t": "ماذا يقيس جهاز ITC؟",
   "x": "عندما يرتبط الدواء بهدفه تنطلق حرارة أو تُمتص. والمعايرة الحرارية متساوية الدرجة (ITC) تقيس هذه الحرارة مباشرة. في الجهاز خليتان متطابقتان: الخلية المرجعية وفيها ماء، وخلية العينة وفيها الإنزيم. نحقن الدواء على دفعات صغيرة، ويقيس الجهاز القدرة اللازمة لإبقاء الخليتين عند درجة الحرارة نفسها."
  },
  {
   "t": "تجربتنا اليوم",
   "x": "هدفنا إنزيم الأنهيدراز الكربوني الثاني (CA II). ومعنا مثبط صغير هو CBS، وفيه مجموعة سلفوناميد. والتجربة الواحدة تجيب عن ثلاثة أسئلة. كم جزيئًا من المثبط يرتبط بالإنزيم الواحد؟ وما قوة هذا الارتباط؟ وما مقدار الحرارة المنطلقة؟ وفي النهاية تقارن نتيجتك بدراسة منشورة."
  }
 ],
 "steps": {
  "ppe": {
   "what": "نلبس القفازات أولًا، ثم نظارة السلامة. ويبقى معطف المختبر مغلقًا طوال التجربة.",
   "why": "تحميك القفازات من المواد الكيميائية، وتحمي التجربة أيضًا. فعلى الجلد بروتينات وأملاح وإنزيمات قد تصل إلى العينة، وهذا الجهاز يقيس أجزاء من المليون من السعر الحراري. أما النظارة فتحمي عينيك من رذاذ المذيبات ومواد التنظيف.",
   "act": [
    [
     "خذ زوجًا من القفازات من العلبة.",
     "فهي تحميك، وتبقي العينة نظيفة."
    ],
    [
     "خذ نظارة السلامة.",
     "فقطرة واحدة من المذيب قد تؤذي العين."
    ]
   ],
   "done": "أنت الآن محمي، وكذلك العينة. تذكر: بدّل القفازات إذا لمست بها الهاتف أو مقبض الباب أو وجهك."
  },
  "plan": {
   "what": "على الحاسوب نختار تركيزين: تركيز الإنزيم في الخلية، وتركيز المثبط في المحقنة. نختار للإنزيم 30 ميكرومولار، وللمثبط عشرة أضعاف هذا التركيز.",
   "why": "يتوقف شكل المنحنى على رقم واحد هو القيمة c، وهي تساوي تقريبًا تركيز الإنزيم مقسومًا على ثابت التفكك KD. بين 10 و100 يظهر المنحنى على شكل حرف S، فنقرأ منه كل النتائج. وإذا كانت أقل صار مسطّحًا، وإذا كانت أكبر صار درجة حادة. ونجعل المثبط أعلى تركيزًا حتى يتشبّع الإنزيم في النهاية.",
   "act": [
    [
     "اضبط تركيز الإنزيم على 30 ميكرومولار.",
     "نتوقع أن يكون ثابت التفكك نحو 1 ميكرومولار، فتكون القيمة c = 30، أي في وسط المدى الجيد."
    ],
    [
     "اضبط تركيز المثبط على 300 ميكرومولار.",
     "عشرة أضعاف تركيز الإنزيم تكفي لملء كل مواقع الارتباط قبل أن تفرغ المحقنة."
    ],
    [
     "اضغط زر تأكيد الخطة.",
     "انظر أولًا إلى المنحنى المتوقع، إذ يجب أن تقع عدة نقاط على الجزء المنحدر منه."
    ]
   ],
   "done": "الخطة جاهزة. تذكر: القيمة c بين 10 و100، وتركيز المثبط نحو عشرة أضعاف تركيز الإنزيم."
  },
  "buffer": {
   "what": "ننقل إلى أنبوب المثبط (CBS) 495 ميكرولترًا من المحلول المنظم. ولا نأخذ أي زجاجة، بل نأخذ محلول الديلزة نفسه، أي المحلول الذي أحاط بالإنزيم طوال الليل.",
   "why": "يشعر الجهاز بكل أنواع الحرارة، لا بحرارة الارتباط وحدها. فإذا اختلف المحلولان قليلًا في الأس الهيدروجيني أو في الأملاح، أطلقت كل حقنة حرارة مزج قد تكون أكبر من حرارة الارتباط. والمحلول المتبقي من الديلزة هو وحده المطابق تمامًا للمحلول المحيط بالإنزيم.",
   "act": [
    [
     "خذ الماصة الكبيرة، وسعتها 1000 ميكرولتر.",
     "نحتاج إلى 495 ميكرولترًا، وكل ماصة دقيقة في مداها فقط."
    ],
    [
     "اسحب 495 ميكرولترًا من زجاجة محلول الديلزة.",
     "محلول PBS الجديد له الوصفة نفسها، لكنه لا يطابقه تمامًا أبدًا."
    ],
    [
     "أضفه إلى أنبوب المثبط.",
     "سيصبح ما في هذا الأنبوب محلول المثبط الذي نملأ به محقنة الحقن."
    ]
   ],
   "done": "للمحلولين الآن الأس الهيدروجيني نفسه والأملاح نفسها. تذكر: طابق المحلولين أولًا، فعدم التطابق يصعب تصحيحه لاحقًا."
  },
  "stock": {
   "what": "نضيف 5 ميكرولترات من المحلول الأم للمثبط إلى الأنبوب نفسه. تركيز هذا المحلول أعلى بمئة مرة، فنصل بعد التخفيف إلى التركيز الذي خططنا له بالضبط.",
   "why": "كثير من المثبطات لا يذوب جيدًا في الماء، لكنه يذوب جيدًا في مذيب DMSO. لذلك نحفظه مركّزًا في هذا المذيب النقي، ثم نخفّفه مئة مرة. فلا يبقى في المحلول من المذيب سوى 1%، وهي نسبة قليلة يتحملها الإنزيم.",
   "act": [
    [
     "خذ الماصة الصغيرة، سعة 10 ميكرولترات.",
     "5 ميكرولترات حجم أصغر من أن تقيسه الماصة الكبيرة."
    ],
    [
     "اسحب 5 ميكرولترات من قارورة المثبط.",
     "نترك هذه القارورة في حرارة الغرفة، لأن مذيب DMSO يتجمد عند نحو 18 درجة مئوية."
    ],
    [
     "أضفها إلى أنبوب المثبط.",
     "اغمس الرأس في السائل واشطفه مرة، حتى لا يبقى فيه شيء."
    ]
   ],
   "done": "محلول المثبط جاهز، وفيه 1% من DMSO. احفظ هذا الرقم، فالخطوة التالية تعتمد عليه."
  },
  "dmso": {
   "what": "نضيف إلى أنبوب الإنزيم في الثلج 5 ميكرولترات من DMSO النقي. فتصبح نسبة المذيب فيه 1%، تمامًا مثل محلول المثبط.",
   "why": "عندما يتخفّف هذا المذيب في الماء تنطلق حرارة كبيرة جدًا. فإذا كان في المحقنة وحدها، ظهرت مع كل حقنة قمة كبيرة لا علاقة لها بالارتباط، واختفت تحتها الإشارة الحقيقية. أما إذا تساوت النسبة في المحلولين، فإن هذه الحرارة تكاد تختفي.",
   "act": [
    [
     "خذ الماصة الصغيرة برأس جديد.",
     "فالرأس المستعمل قد ينقل المثبط إلى الإنزيم."
    ],
    [
     "اسحب 5 ميكرولترات من DMSO النقي.",
     "في هذه القارورة مذيب فقط، من دون مثبط."
    ],
    [
     "أضفها إلى أنبوب الإنزيم في الثلج.",
     "أضف ببطء، واخلط برفق. والبرودة تحافظ على ثبات الإنزيم."
    ]
   ],
   "done": "أصبح المحلولان متطابقين في الأملاح وفي المذيب. والفرق الوحيد بينهما أن في أحدهما الإنزيم، وفي الآخر المثبط."
  },
  "a280": {
   "what": "نضع 2 ميكرولتر من محلول الإنزيم على مقياس الطيف الضوئي، ونقيس الامتصاصية عند 280 نانومترًا. وقد ضُبط الجهاز على الصفر من قبل بالمحلول المنظم نفسه.",
   "why": "يمتص الحمضان الأمينيان التربتوفان والتيروزين الضوء عند هذا الطول الموجي. فتدلنا الامتصاصية على كمية البروتين الموجودة فعلًا في الأنبوب، لأن جزءًا من البروتين يُفقد دائمًا أثناء الديلزة. وإذا أخطأنا في التركيز بنسبة 10%، أخطأنا بالنسبة نفسها في عدد مواقع الارتباط n.",
   "act": [
    [
     "خذ الماصة الصغيرة.",
     "نحتاج إلى 2 ميكرولتر فقط، لأن الإنزيم غالي الثمن."
    ],
    [
     "اسحب 2 ميكرولتر من أنبوب الإنزيم.",
     "نقيس بعد إضافة المذيب، لأن هذا هو المحلول الذي سيدخل الخلية."
    ],
    [
     "ضع القطرة على قاعدة القياس.",
     "يجب أن تلامس القطرة السطحين، من دون فقاعة هواء."
    ],
    [
     "اضغط زر القياس.",
     "التركيز هو الامتصاصية مقسومة على معامل الامتصاص المولاري للإنزيم."
    ]
   ],
   "done": "أنت تعرف الآن التركيز الحقيقي للإنزيم، وهو موافق للخطة. تذكر: قسه في كل تجربة، ولا تنقله أبدًا من الملصق."
  },
  "spin": {
   "what": "ندير الأنبوبين في جهاز الطرد المركزي 5 دقائق، بقوة تعادل 14,000 ضعف الجاذبية الأرضية. ونضع الأنبوبين متقابلين تمامًا.",
   "why": "الجسيمات الصغيرة وتكتلات البروتين تشوّش الإشارة في الخلية. والطرد المركزي يدفعها إلى قاع الأنبوب، فنستعمل السائل الصافي من الأعلى. ولا بد أن يوازن كل من الأنبوبين الآخر، لأن الدوار غير المتوازن يهتز بعنف وقد يتلف الجهاز.",
   "act": [
    [
     "خذ أنبوب الإنزيم من الثلج، وضعه في الدوار.",
     "لكل موضع في الدوار موضع يقابله."
    ],
    [
     "ضع أنبوب المثبط في الموضع المقابل تمامًا.",
     "في الأنبوبين الحجم نفسه، فيوازن أحدهما الآخر."
    ],
    [
     "أغلق الغطاء.",
     "لا يدور الجهاز ما دام الغطاء مفتوحًا."
    ],
    [
     "اضغط زر البدء.",
     "خلال 5 دقائق تتجمع كل الجسيمات في القاع. ونحن نسرّع الوقت هنا."
    ]
   ],
   "done": "أصبح المحلولان صافيين. تذكر: اسحب السائل من الأعلى، ولا تلمس الراسب في القاع."
  },
  "degas": {
   "what": "نضع الأنبوبين مفتوحين في جهاز إزالة الغازات. ثم نغلق الغطاء، ونشغّل مضخة التفريغ 10 دقائق.",
   "why": "الماء البارد يذيب من الهواء أكثر مما يذيبه الماء الدافئ. وعيناتنا خرجت من الثلج، بينما تعمل الخلية عند 25 درجة مئوية. فإذا دفئ المحلول داخل الخلية خرج الهواء على شكل فقاعات، وكل فقاعة تسبّب قمة حادة زائفة في الإشارة.",
   "act": [
    [
     "ضع أنبوب الإنزيم في جهاز إزالة الغازات.",
     "يبقى الأنبوب مفتوحًا حتى يخرج الهواء."
    ],
    [
     "ضع أنبوب المثبط بجانبه.",
     "فالفقاعة في المحقنة مضرة أيضًا، لأنها تغيّر الحجم المحقون."
    ],
    [
     "أغلق الغطاء.",
     "لا يتم التفريغ إلا في حجرة مغلقة."
    ],
    [
     "شغّل مضخة التفريغ.",
     "الضغط المنخفض يخرج الهواء الذائب، كما يخرج الغاز حين تفتح زجاجة مشروب غازي."
    ]
   ],
   "done": "العينتان جاهزتان: متطابقتان، ومعروفتا التركيز، وصافيتان، وخاليتان من الهواء. لننقلهما الآن إلى المسعر."
  },
  "wash": {
   "what": "ندخل مسبار الغسيل في خلية العينة، ثم نشغّل الغسيل الآلي: بمحلول التنظيف أولًا، ثم بالماء، وأخيرًا بالمحلول المنظم نفسه.",
   "why": "قد يلتصق بروتين التجربة السابقة بجدار الخلية، فيرتبط بالمثبط، أو يجعل خط الأساس ينحرف. ونختم بالمحلول المنظم نفسه، لأن قطرات قليلة تبقى دائمًا في الخلية، ويجب ألا تغيّر هذه القطرات العينة.",
   "act": [
    [
     "خذ مسبار الغسيل.",
     "إنه أنبوب رفيع يدخل السائل إلى الخلية، ثم يسحبه منها."
    ],
    [
     "ضعه في خلية العينة.",
     "يجب أن يصل إلى القاع حتى تُشطف الخلية كلها."
    ],
    [
     "اضغط زر الغسيل على الشاشة.",
     "محلول التنظيف يزيل البروتين، والماء يزيل محلول التنظيف، والمحلول المنظم يزيل الماء."
    ]
   ],
   "done": "الخلية نظيفة، ومبلّلة بمحلولنا المنظم. والخلية النظيفة هي أفضل وقاية من انحراف خط الأساس."
  },
  "ref": {
   "what": "نملأ الخلية المرجعية بحجم 300 ميكرولتر من الماء الخالي من الغازات. ونستعمل لذلك المحقنة الزجاجية الطويلة.",
   "why": "المسعر لا يقيس حرارة خلية واحدة، بل يقارن بين خليتين متطابقتين. لذلك تحتاج الخلية المرجعية إلى سائل يسخن مثل العينة، لكن لا يحدث فيه أي تفاعل. والماء يشبه المحلول المنظم المخفّف كثيرًا، ولا نحقن فيه شيئًا أبدًا.",
   "act": [
    [
     "خذ المحقنة الزجاجية الطويلة.",
     "إبرتها الطويلة تصل إلى قاع الخلية."
    ],
    [
     "اسحب 300 ميكرولتر من الماء الخالي من الغازات.",
     "تتسع الخلية لنحو 200 ميكرولتر، والحجم الزائد يضمن أن تمتلئ تمامًا."
    ],
    [
     "املأ الخلية المرجعية ببطء من الأسفل.",
     "فيدفع الماء الهواء إلى الأعلى وإلى الخارج."
    ]
   ],
   "done": "الخلية المرجعية ممتلئة. ويمكن أن يبقى الماء فيها عدة أيام."
  },
  "cell": {
   "what": "نسحب 300 ميكرولتر من محلول الإنزيم، ثم نملأ خلية العينة ببطء من القاع إلى الأعلى. ونختم بثلاث دفعات قصيرة.",
   "why": "هذه أدق خطوة في التجربة. ففقاعة الهواء في الخلية تعطي قممًا زائفة، وتنقص الحجم الفعّال. وعندما نملأ ببطء من القاع يدفع السائل الهواء إلى الأعلى. أما الدفعات القصيرة فتزيل الفقاعات الصغيرة الملتصقة بالجدار.",
   "act": [
    [
     "خذ المحقنة الزجاجية الطويلة.",
     "لقد شُطفت وجُفّفت، حتى لا يخفّف الماء الإنزيم."
    ],
    [
     "اسحب 300 ميكرولتر من أنبوب الإنزيم.",
     "اسحب على مهل، فالسحب السريع يكوّن رغوة وفقاعات."
    ],
    [
     "أنزل الإبرة في خلية العينة.",
     "المس القاع برفق، ثم ارفع الإبرة 1 مليمتر."
    ],
    [
     "اضغط باستمرار، واملأ ببطء.",
     "يصعد السائل من القاع، ويطرد الهواء."
    ],
    [
     "أعط ثلاث دفعات قصيرة.",
     "كل دفعة تزيل الفقاعات الصغيرة عن الجدار."
    ]
   ],
   "done": "الخلية ممتلئة وخالية من الفقاعات. وقد أزلنا السائل الزائد من الأعلى، حتى يكون المستوى واحدًا في كل تجربة."
  },
  "syringe": {
   "what": "نضع أنبوب المثبط تحت الحاقن، فيسحب المحرّك 40 ميكرولترًا إلى المحقنة الزجاجية. ثم نبحث عن فقاعات الهواء، ونزيلها بإفراغ المحقنة وإعادة ملئها.",
   "why": "يحسب الجهاز كمية المثبط من الحجم المحقون. والهواء ينضغط، أما السائل فيكاد لا ينضغط. فإذا وُجدت فقاعة تحت المكبس، ضغطت الحقنات الأولى الفقاعة فقط، ودخل الخلية مثبط أقل. وعندئذ تكون n وKD خاطئتين.",
   "act": [
    [
     "ضع أنبوب المثبط تحت الحاقن.",
     "يجب أن تكون الإبرة عميقة في السائل، حتى لا تسحب هواء."
    ],
    [
     "اضغط زر ملء المحقنة على الشاشة.",
     "يسحب المحرّك 40 ميكرولترًا من محلول المثبط."
    ],
    [
     "اضغط زر الإفراغ وإعادة الملء حتى تختفي الفقاعة.",
     "يدفع المحرّك السائل كله إلى الخارج ثم يسحبه من جديد، فتخرج الفقاعة معه."
    ]
   ],
   "done": "المحقنة ممتلئة ولا فقاعة فيها. والآن تعطي كل حقنة الحجم الذي يحسبه البرنامج بالضبط."
  },
  "insert": {
   "what": "نمسح الإبرة من الخارج بمنديل خالٍ من الوبر. ثم نرفع الحاقن، وننزله في خلية العينة حتى يستقر في مكانه.",
   "why": "لو بقيت قطرة من المثبط على الإبرة لدخلت الخلية قبل الحقنة الأولى، ولاستهلكت جزءًا من الإنزيم من دون أن تُقاس. والإبرة هي المقلّب أيضًا، وتدور 750 مرة في الدقيقة. فإذا كانت منحنية لامست الجدار، وأعطت إشارة زائفة.",
   "act": [
    [
     "خذ منديلًا خاليًا من الوبر.",
     "فالمنديل العادي يترك أليافًا في الخلية."
    ],
    [
     "امسح الإبرة من الأعلى إلى الأسفل.",
     "لا تلمس فتحة الطرف، حتى لا يمتص المنديل السائل منها."
    ],
    [
     "أمسك الحاقن.",
     "احمله قائمًا، ولا تضعه أبدًا على الطاولة، فالإبرة تنحني بسهولة."
    ],
    [
     "أنزله في خلية العينة.",
     "أنزله عموديًا حتى يثبت في مكانه."
    ]
   ],
   "done": "الحاقن في مكانه، والمسعر جاهز للتشغيل."
  },
  "params": {
   "what": "نراجع إعدادات التشغيل على الشاشة. الحقنة الأولى صغيرة جدًا، ثم تأتي 18 حقنة، حجم كل منها 2 ميكرولتر. ونصحّح قيمتين: سرعة التقليب، والزمن بين الحقنات.",
   "why": "التقليب الجيد يمزج كل حقنة في ثوانٍ قليلة، أما التقليب البطيء فيجعل القمم عريضة. وبعد كل قمة تحتاج الإشارة إلى وقت حتى تعود إلى خط الأساس. فإذا جاءت الحقنة التالية مبكرة تداخلت القمم، وصارت مساحاتها خاطئة.",
   "act": [
    [
     "اضبط سرعة التقليب على 750 دورة في الدقيقة.",
     "هذه السرعة تمزج جيدًا، من دون رغوة."
    ],
    [
     "اضبط الزمن بين الحقنات على 150 ثانية.",
     "فتعود كل قمة إلى خط الأساس قبل الحقنة التالية."
    ],
    [
     "اضغط زر تطبيق الإعدادات.",
     "راجع درجة الحرارة أيضًا: 25 درجة مئوية، كما في الدراسة المنشورة."
    ]
   ],
   "done": "الإعدادات سليمة. وتستغرق التجربة كلها أقل من 50 دقيقة بقليل."
  },
  "start": {
   "what": "نضغط زر البدء. فيضبط الجهاز حرارة الخليتين عند 25 درجة مئوية، ويبدأ التقليب. ثم ننتظر حتى يصبح الخط الأزرق مستقيمًا.",
   "why": "يبين الخط الأزرق القدرة التفاضلية. وهي قدرة التسخين التي تبقي خلية العينة عند درجة حرارة الخلية المرجعية نفسها. وهذا هو خط الصفر عندنا. فإذا كان ما زال يتحرك عند الحقنة الأولى، فلن نعرف الحجم الحقيقي للقمة.",
   "act": [
    [
     "اضغط زر البدء على الشاشة.",
     "يحتاج الجهاز الآن إلى الهدوء، فلا تلمسه، ولا تتكئ على الطاولة."
    ],
    [
     "انتظر حتى تستقر الإشارة.",
     "يرتفع الخط إلى نحو 10 µcal/s، ثم يثبت. ونحن نسرّع الوقت هنا."
    ]
   ],
   "done": "خط الأساس مستقيم وهادئ. والآن تبدأ الحقنة الأولى."
  },
  "run": {
   "what": "يعمل الجهاز الآن وحده، ويحقن المثبط 19 مرة. راقب مكانين: الإشارة على الشاشة، والخلية المكبّرة على اليسار، حيث ترى الجزيئات.",
   "why": "عندما يرتبط المثبط بالإنزيم تنطلق حرارة داخل خلية العينة. فيحتاج الجهاز إلى قدرة أقل ليبقي الخلية دافئة، وينزل الخط ويرسم قمة نحو الأسفل. وحجم كل قمة يخبرنا كم جزيئًا ارتبط.",
   "act": [
    [
     "تابع القمم على الشاشة.",
     "القمة الأولى صغيرة، لأن الحقنة الأولى صغيرة جدًا. ولن نستعملها لاحقًا."
    ],
    [
     "انظر إلى الخلية المكبّرة على اليسار.",
     "كثير من الإنزيمات يحمل مثبطًا الآن. والمواقع الفارغة تقل، فيرتبط عدد أقل من الجزيئات، وتصغر القمم."
    ]
   ],
   "done": "انتهت المعايرة. أعطتنا 19 حقنة 19 قمة. والآن نحوّل هذه القمم إلى أرقام."
  },
  "integrate": {
   "what": "نحدّد خط الأساس للقمم، ثم يحسب البرنامج مساحة كل قمة.",
   "why": "الإشارة قدرة، أي حرارة في الثانية. ومساحة القمة هي القدرة مضروبة في الزمن، أي حرارة تلك الحقنة. ثم نقسم هذه الحرارة على كمية المثبط المحقونة، فتصبح كل قمة نقطة واحدة على منحنى الارتباط.",
   "act": [
    [
     "اضغط زر خط الأساس.",
     "هذا الخط يفصل القمة عن القدرة الثابتة للجهاز."
    ],
    [
     "اضغط زر التكامل.",
     "تتحوّل كل مساحة إلى نقطة واحدة. والقمم الكبيرة تعطي نقاطًا بعيدة تحت الصفر."
    ]
   ],
   "done": "تحوّلت 19 قمة إلى 19 نقطة. ويمكنك أن ترى شكل حرف S منذ الآن."
  },
  "control": {
   "what": "نطرح نتيجة تجربة ثانية هي التجربة الضابطة. وفيها حُقن المثبط نفسه في المحلول المنظم، من دون إنزيم.",
   "why": "تطلق كل حقنة أيضًا حرارة قليلة ليست من الارتباط، لأن المثبط يتخفّف والسوائل تمتزج. والتجربة الضابطة تقيس هذا الجزء وحده. فلا يبقى بعد الطرح إلا حرارة الارتباط، وينتهي المنحنى عند الصفر.",
   "act": [
    [
     "اضغط زر طرح التجربة الضابطة.",
     "راقب النقاط الأخيرة وهي تنتقل إلى الصفر. أما الحقنة الأولى فتصبح دائرة فارغة، لأننا نستبعدها."
    ]
   ],
   "done": "ينتهي المنحنى الآن عند الصفر. وما بقي هو حرارة الارتباط فقط."
  },
  "fit": {
   "what": "نوائم نموذجًا رياضيًا مع النقاط. ونبدأ بأبسط نموذج: نوع واحد من مواقع الارتباط، وكل المواقع متماثلة.",
   "why": "يحوّل النموذج شكل المنحنى إلى ثلاثة أرقام. فموضع الجزء المنحدر يعطي n، أي عدد المواقع. وشدة الانحدار تعطي KD، أي قوة الارتباط. وارتفاع المنحنى يعطي ΔH، أي حرارة الارتباط. وقد يقترب نموذج أكثر تعقيدًا من النقاط أكثر، لكن هذا لا يجعله أصح.",
   "act": [
    [
     "اضغط زر مواءمة نموذج الموقع الواحد.",
     "يجب أن يمر الخط بالنقاط من دون انحراف منتظم."
    ]
   ],
   "done": "يتبع الخط النقاط بدقة. فالنموذج يفسّر البيانات، وللأرقام معنى."
  },
  "interpret": {
   "what": "نقرأ النتيجة معًا أولًا. ثم تجيب عن 6 أسئلة، وبعدها تتسلم تقريرك.",
   "why": "الأرقام وحدها ليست استنتاجًا. فيجب أن تخبرنا بشيء عن الدواء وهدفه: كم جزيئًا يرتبط، وما قوة الارتباط، وأي القوى تجمعهما. والعالم الجيد يسأل أيضًا: هل البيانات جيدة بما يكفي لكي نثق بها؟",
   "act": [
    [
     "أجب عن الأسئلة.",
     "بعد كل إجابة تسمع شرحًا قصيرًا."
    ],
    [
     "اقرأ تقريرك.",
     "إنه يقارن نتائجك بدراسة منشورة شارك فيها 14 مختبرًا."
    ]
   ],
   "done": "أحسنت. لقد وصفت كيف يرتبط دواء بهدفه، بأرقام يستطيع العلماء الآخرون أن يتحققوا منها."
  },
  "cleanup": {
   "what": "نعيد الحاقن إلى حامله، ونغسل خلية العينة فورًا، ثم نرمي القفازات في نفايات المختبر.",
   "why": "البروتين الذي يجف في الخلية يلتصق بجدارها كالغراء، وتصعب إزالته جدًا. فتبدأ التجربة التالية بخلية متسخة وخط أساس منحرف. أما القفازات المستعملة فتحمل آثار كل ما لمسته، لذلك لا تغادر المختبر أبدًا.",
   "act": [
    [
     "أعد الحاقن إلى حامله.",
     "فهناك تكون الإبرة محمية من الانحناء."
    ],
    [
     "اضغط زر الغسيل على الشاشة.",
     "نغسل فورًا، ما دام البروتين ذائبًا."
    ],
    [
     "ارمِ القفازات في نفايات المختبر.",
     "ثم اغسل يديك."
    ]
   ],
   "done": "المسعر نظيف، وجاهز للطالب التالي. تهانينا، لقد أكملت تجربة ITC كاملة."
  }
 },
 "more": {
  "run1": [
   "القمم الآن كبيرة.",
   "فالإنزيم الحر كثير، ويكاد كل جزيء من المثبط يجد موقعًا فارغًا. لذلك تعطي كل حقنة الحرارة نفسها تقريبًا."
  ],
  "run3": [
   "لقد تشبّع الإنزيم.",
   "امتلأت كل المواقع، والمثبط الذي يدخل الآن لا يجد ما يرتبط به. والقمم الصغيرة الباقية هي حرارة التخفيف."
  ],
  "read_n": [
   "عدد المواقع n",
   "n قريبة من واحد. أي إن جزيئًا واحدًا من المثبط يرتبط بجزيء واحد من الإنزيم. وإذا كانت أقل من واحد بقليل فهذا طبيعي، لأن جزءًا صغيرًا من الإنزيم غير نشط."
  ],
  "read_kd": [
   "قوة الارتباط KD",
   "KD قريبة من 1 ميكرومولار. عند هذا التركيز من المثبط الحر يكون نصف الإنزيم مشغولًا. وكلما صغر هذا الرقم كان الارتباط أقوى. وكثير من الأدوية الجيدة يصل إلى مدى النانومولار."
  ],
  "read_dh": [
   "حرارة الارتباط ΔH",
   "ΔH سالبة، نحو −10 kcal/mol. فالارتباط يطلق حرارة، لأن روابط جديدة تتكوّن. نيتروجين السلفوناميد يرتبط بأيون الزنك، والروابط الهيدروجينية تثبّت المثبط في مكانه."
  ],
  "read_dg": [
   "الموازنة: ΔG و−TΔS",
   "ΔG هي مجموع الجزأين. والحد −TΔS موجب، أي إن الإنتروبي تعاكس الارتباط، لأن المثبط يفقد حرية الحركة. فالإنثالبي هي التي تقود هذا الارتباط."
  ],
  "go_safety": [
   "",
   "لنبدأ بالسلامة. اتبع العلامة المضيئة على الأرض."
  ],
  "go_screen": [
   "",
   "ننتقل الآن إلى حاسوب التحكم."
  ],
  "go_prep": [
   "",
   "ننتقل الآن إلى طاولة تحضير العينات. اتبع العلامة المضيئة على الأرض."
  ],
  "go_itc": [
   "",
   "ننتقل الآن إلى المسعر."
  ],
  "end": [
   "ماذا تعلمت؟",
   "لقد حضّرت عينتين متطابقتين، وملأت المسعر من دون فقاعات، وقست حرارة كل حقنة. ثم حوّلتها إلى n وKD وΔH. جرّب الآن وضع التدريب. هناك تعمل وحدك، وترى في بياناتك أثر كل خطأ."
  ]
 }
}
};
