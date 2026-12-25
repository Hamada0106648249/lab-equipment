// Tutor mode, English. { shown | spoken } where the voice needs another spelling; abbreviations and units are spelled out by speech.mjs
export default {
  intro: [
    { t: 'Welcome', x: 'Welcome to the Bioinformatika calorimetry lab. I am your tutor, and I stay with you during the whole experiment. Before every step, this window shows you what we do, and why we do it. Then the window moves to the side, and I guide you through every action.' },
    { t: 'What does ITC measure?', x: 'When a drug binds to its target, heat is released or absorbed. ITC, isothermal titration calorimetry, measures this heat directly. The instrument has two identical cells. The reference cell holds water, and the sample cell holds the enzyme. We inject the drug in small portions, and the instrument measures the power that it needs to keep both cells at the same temperature.' },
    { t: 'Our experiment today', x: 'Our target is an enzyme, carbonic anhydrase {II|two}. Our ligand is CBS, a small inhibitor with a sulfonamide group. One experiment answers three questions. How many inhibitor molecules bind to one enzyme? How tightly do they bind? And how much heat is released? At the end, you compare your result with a published study.' }
  ],
  steps: {
    ppe: {
      what: 'We put on the gloves first, and then the safety glasses. The laboratory coat stays closed during the whole experiment.',
      why: 'The gloves protect you from the chemicals. They also protect the experiment. Your skin carries proteins, salts and enzymes that can get into the sample, and this instrument measures millionths of a calorie. The glasses protect your eyes from a splash of solvent or detergent.',
      act: [['Take a pair of gloves from the box.', 'They protect you, and they keep the sample clean.'], ['Take the safety glasses.', 'A single drop of solvent can injure an eye.']],
      done: 'You are protected now, and so is the sample. Remember: change the gloves after you touch a phone, a door handle or your face.' },
    plan: {
      what: 'On the computer we choose two concentrations: the enzyme in the cell, and the inhibitor in the syringe. We take 30 µM for the enzyme, and ten times more for the inhibitor.',
      why: 'The shape of the curve depends on one number, the c value. It is roughly the enzyme concentration divided by KD. Between 10 and 100, the curve has a clear S shape, and we can read all results from it. With a lower c it is flat, and with a higher c it is a sharp step. The inhibitor is more concentrated, so that the enzyme is saturated at the end.',
      act: [['Set the enzyme concentration to 30 µM.', 'We expect a KD of about 1 µM. So {c = 30|the c value is thirty}, in the middle of the good range.'], ['Set the inhibitor concentration to 300 µM.', 'Ten times the enzyme concentration fills all binding sites before the syringe is empty.'], ['Press Confirm plan.', 'Look at the expected curve first. Several points must lie on its slope.']],
      done: 'The plan is ready. Remember: c between 10 and 100, and an inhibitor that is about ten times more concentrated than the enzyme.' },
    buffer: {
      what: 'We transfer 495 µL of buffer into the CBS tube. We do not take just any bottle. We take the dialysis buffer: the solution that surrounded the enzyme during the night.',
      why: 'The instrument feels every kind of heat, not only the heat of binding. If the two solutions differ a little in pH or salt, every injection releases a heat of mixing, and this heat can be larger than the heat of binding. Only the buffer that is left from the dialysis is exactly the same as the solution around the enzyme.',
      act: [['Pick up the large pipette, 1000 µL.', 'We need 495 µL, and every pipette is accurate only within its own range.'], ['Draw 495 µL from the bottle of dialysis buffer.', 'Fresh PBS has the same recipe, but it is never exactly the same.'], ['Add it to the CBS tube.', 'This tube becomes the inhibitor solution for the injection syringe.']],
      done: 'Both solutions now have the same pH and the same salt. Remember: match the solutions first, because a mismatch is very hard to correct later.' },
    stock: {
      what: 'We add 5 µL of the CBS stock solution to the same tube. The stock is 100 times more concentrated, so after dilution we have exactly the concentration of our plan.',
      why: 'Many inhibitors do not dissolve well in water, but they dissolve very well in DMSO. So we keep a concentrated stock in pure DMSO, and dilute it 100 times. The final solution contains only 1% DMSO, and the enzyme tolerates this small amount.',
      act: [['Pick up the small pipette, 10 µL.', '5 µL is too small a volume for the large pipette.'], ['Draw 5 µL from the CBS stock vial.', 'The vial stands at room temperature, because DMSO freezes at about 18 °C.'], ['Add it to the CBS tube.', 'Dip the tip into the liquid, and rinse it once, so that nothing stays inside.']],
      done: 'The inhibitor solution is ready, and it contains 1% DMSO. Keep this number in mind. The next step depends on it.' },
    dmso: {
      what: 'We add 5 µL of pure DMSO to the enzyme tube on ice. Now the enzyme solution also contains 1% DMSO, exactly like the inhibitor solution.',
      why: 'When DMSO is diluted in water, it releases a very large heat. If only the syringe contains DMSO, every injection gives a large peak that has nothing to do with binding, and the real signal disappears under it. If both solutions contain the same percentage, this heat almost vanishes.',
      act: [['Pick up the small pipette, with a new tip.', 'A used tip could carry inhibitor into the enzyme.'], ['Draw 5 µL of pure DMSO.', 'This vial contains only the solvent, without inhibitor.'], ['Add it to the CA II tube, on ice.', 'Add it slowly, and mix gently. The cold keeps the enzyme stable.']],
      done: 'The two solutions now match in salt and in solvent. The only difference is the enzyme in one, and the inhibitor in the other.' },
    a280: {
      what: 'We place 2 µL of the enzyme solution on the spectrophotometer, and measure its absorbance at 280 {nm|nanometres}. The instrument was already set to zero with the same buffer.',
      why: 'The amino acids tryptophan and tyrosine absorb light at this wavelength. So the absorbance tells us how much protein is really in the tube. Some protein is always lost during dialysis. If the concentration is wrong by 10%, the number of binding sites, n, is wrong by 10% as well.',
      act: [['Pick up the small pipette.', 'We need only 2 µL, because the enzyme is expensive.'], ['Draw 2 µL from the CA II tube.', 'We measure after adding the DMSO, because this is the solution that goes into the cell.'], ['Place the drop on the pedestal.', 'The drop must touch both surfaces, without an air bubble.'], ['Press Measure.', 'The concentration is the absorbance divided by the extinction coefficient of the enzyme.']],
      done: 'Now you know the real enzyme concentration, and it agrees with the plan. Remember: measure it for every experiment, and never copy it from the label.' },
    spin: {
      what: 'We spin both tubes in the centrifuge for 5 minutes, at {14,000 × g|fourteen thousand times gravity}. The two tubes stand exactly opposite each other.',
      why: 'Small particles and clumps of protein disturb the signal in the cell. The centrifuge presses them to the bottom of the tube, and we use the clear liquid above. The tubes must balance each other, because an unbalanced rotor shakes violently and can destroy the centrifuge.',
      act: [['Take the CA II tube from the ice, and place it in the rotor.', 'Every position in the rotor has a partner on the other side.'], ['Place the CBS tube exactly opposite.', 'Both tubes hold the same volume, so they balance each other.'], ['Close the lid.', 'The rotor cannot start while the lid is open.'], ['Press Start.', 'In 5 minutes, all particles collect at the bottom. We speed up the time here.']],
      done: 'The solutions are clear. Remember: take the liquid from the top, and do not touch the pellet at the bottom.' },
    degas: {
      what: 'We place both tubes, open, in the degasser. Then we close the lid, and switch on the vacuum for 10 minutes.',
      why: 'Cold water holds more dissolved air than warm water. Our samples come from the ice, but the cell works at 25 °C. When the solution warms up inside the cell, the air comes out as bubbles, and every bubble gives a sharp false peak in the signal.',
      act: [['Place the CA II tube in the degasser.', 'The tube stays open, so that the air can leave.'], ['Place the CBS tube next to it.', 'A bubble in the syringe is harmful too, because it changes the injected volume.'], ['Close the lid.', 'A vacuum needs a closed chamber.'], ['Switch on the vacuum.', 'Low pressure pulls out the dissolved air, like the gas that escapes when you open a fizzy drink.']],
      done: 'The samples are ready: matched, measured, clear, and free of air. Now we bring them to the calorimeter.' },
    wash: {
      what: 'We place the wash probe in the sample cell, and start the automatic wash: first with detergent, then with water, and finally with our own buffer.',
      why: 'Protein from the last experiment can stick to the wall of the cell. It can bind the inhibitor, or make the baseline drift. We finish with our own buffer, because a few drops always stay in the cell, and these drops must not change the sample.',
      act: [['Pick up the wash probe.', 'It is a thin tube that brings liquid into the cell, and takes it out again.'], ['Place it in the sample cell.', 'It must reach the bottom, so that the whole cell is rinsed.'], ['Press Wash on the screen.', 'The detergent removes the protein, the water removes the detergent, and the buffer removes the water.']],
      done: 'The cell is clean, and wet with our own buffer. A clean cell is the best protection against a drifting baseline.' },
    ref: {
      what: 'We fill the reference cell with 300 µL of degassed water. We use the long glass syringe.',
      why: 'The calorimeter does not measure the temperature of one cell. It compares two identical cells. So the reference cell needs a liquid that warms up like the sample, but in which no reaction takes place. Water is very similar to a dilute buffer, and nothing is ever injected into it.',
      act: [['Pick up the long glass syringe.', 'Its long needle reaches the bottom of the cell.'], ['Draw 300 µL of degassed water.', 'The cell holds about 200 µL. The extra volume makes sure that it is completely full.'], ['Fill the reference cell slowly, from the bottom.', 'The water pushes the air upwards and out.']],
      done: 'The reference cell is full. The water can stay in it for several days.' },
    cell: {
      what: 'We draw 300 µL of the enzyme, and fill the sample cell slowly, from the bottom to the top. We finish with three short bursts.',
      why: 'This is the most delicate step of the experiment. An air bubble in the cell gives false peaks, and it reduces the active volume. When we fill slowly from the bottom, the liquid pushes the air upwards. The short bursts remove the small bubbles that still stick to the wall.',
      act: [['Pick up the long glass syringe.', 'It was rinsed and dried, so that no water dilutes the enzyme.'], ['Draw 300 µL from the CA II tube.', 'Draw slowly. Fast suction makes foam and bubbles.'], ['Lower the needle into the sample cell.', 'Touch the bottom gently, and then lift the needle by 1 {mm|millimetre}.'], ['Press and hold, and fill slowly.', 'The liquid rises from the bottom, and pushes the air out.'], ['Give three short bursts.', 'Each burst knocks small bubbles off the wall.']],
      done: 'The cell is full, and free of bubbles. We removed the excess liquid from the top, so that the level is the same in every experiment.' },
    syringe: {
      what: 'We place the CBS tube under the injector, and the motor draws 40 µL into the glass syringe. Then we look for air bubbles, and remove them with purge and refill.',
      why: 'The instrument calculates the amount of inhibitor from the injected volume. Air can be compressed, but a liquid almost cannot. If there is a bubble under the plunger, the first injections only compress the bubble, and less inhibitor enters the cell. Then n and KD are wrong.',
      act: [['Place the CBS tube under the injector.', 'The needle must stand deep in the liquid, so that it draws no air.'], ['Press Fill on the screen.', 'The motor draws 40 µL of the inhibitor.'], ['Press Purge and refill, until the bubble is gone.', 'The motor pushes all the liquid out, and draws it in again. The bubble leaves with it.']],
      done: 'The syringe is full, and there is no bubble. Now every injection delivers exactly the volume that the software calculates.' },
    insert: {
      what: 'We wipe the outside of the needle with a lint-free tissue. Then we lift the injector, and lower it into the sample cell until it is seated.',
      why: 'A drop of inhibitor on the needle would enter the cell before the first injection, and use up some of the enzyme without being measured. The needle is also the stirrer. It turns 750 times per minute. If it is bent, it touches the wall and gives a false signal.',
      act: [['Take a lint-free tissue.', 'Ordinary paper leaves fibres in the cell.'], ['Wipe the needle, from the top to the bottom.', 'Do not touch the opening at the end, or the tissue pulls liquid out of it.'], ['Pick up the injector.', 'Hold it upright, and never lay it on the bench. The needle bends easily.'], ['Lower it into the sample cell.', 'Move it straight down, until it is firmly in place.']],
      done: 'The injector is in place, and the calorimeter is ready to run.' },
    params: {
      what: 'We check the run settings on the screen. The first injection is very small, and then there are 18 injections of 2 µL each. We correct two values: the stirring speed, and the time between the injections.',
      why: 'Good stirring mixes every injection within a few seconds. Slow stirring makes the peaks broad. After each peak, the signal needs time to return to the baseline. If the next injection comes too early, the peaks overlap, and their areas are wrong.',
      act: [['Set the stirring speed to 750 rpm.', 'This speed mixes well, without foam.'], ['Set the time between injections to 150 seconds.', 'Every peak can return to the baseline before the next injection.'], ['Press Apply settings.', 'Check the temperature too. It is 25 °C, the same as in the published study.']],
      done: 'The settings are good. The whole run takes a little less than 50 minutes.' },
    start: {
      what: 'We press Start. The instrument brings both cells to 25 °C, and the stirrer begins to turn. Then we wait until the blue line is flat.',
      why: 'The blue line shows the differential power. This is the heating power that keeps the sample cell at the same temperature as the reference cell. It is our zero line. If the line is still moving at the first injection, we cannot know the true size of the peak.',
      act: [['Press Start on the screen.', 'The instrument now needs rest. Do not touch it, and do not lean on the bench.'], ['Wait until the signal is stable.', 'The line rises to about 10 {µcal/s|microcalories per second}, and stays there. We speed up the time here.']],
      done: 'The baseline is flat and quiet. Now the first injection begins.' },
    run: {
      what: 'The instrument works alone now, and injects the inhibitor 19 times. Watch two places: the signal on the screen, and the enlarged cell on the left, where you can see the molecules.',
      why: 'When the inhibitor binds to the enzyme, heat is released inside the sample cell. So the instrument needs less power to keep the cell warm, and the line goes down and forms a peak. The size of each peak tells us how many molecules have bound.',
      act: [['Follow the peaks on the screen.', 'The first peak is small, because the first injection is very small. We will not use it later.'], ['Look at the enlarged cell on the left.', 'Many enzymes carry an inhibitor now. Fewer sites are free, so fewer molecules can bind, and the peaks become smaller.']],
      done: 'The titration is finished. 19 injections gave us 19 peaks. Now we turn these peaks into numbers.' },
    integrate: {
      what: 'We set the baseline of the peaks, and then the software calculates the area of every peak.',
      why: 'The signal is a power, which means heat per second. The area of a peak is power multiplied by time, so it is the heat of that injection. We divide this heat by the amount of inhibitor that was injected, and every peak becomes one point of the binding curve.',
      act: [['Press Set baseline.', 'The baseline separates the peak from the constant power of the instrument.'], ['Press Integrate.', 'Every area becomes one point. Large peaks give points far below zero.']],
      done: '19 peaks have become 19 points. You can already see the S shape.' },
    control: {
      what: 'We subtract the result of a second experiment, the control. In the control, the same inhibitor was injected into buffer, without enzyme.',
      why: 'Every injection also releases a little heat that is not binding, because the inhibitor is diluted and the liquids mix. The control measures only this part. After the subtraction, only the heat of binding is left, and the curve ends at zero.',
      act: [['Press Subtract control.', 'Watch the last points move to zero. The first injection becomes an open circle, because we leave it out.']],
      done: 'The curve now ends at zero. What is left is only the heat of binding.' },
    fit: {
      what: 'We fit a mathematical model to the points. We begin with the simplest one: one kind of binding site, and all sites are identical.',
      why: 'The model turns the shape of the curve into three numbers. The position of the steep part gives n, the number of sites. The steepness gives KD, the strength of binding. The height of the curve gives ΔH, the heat of binding. A more complicated model may follow the points better, but that does not make it more correct.',
      act: [['Press Fit one-site model.', 'The line must pass through the points, without a regular deviation.']],
      done: 'The line follows the points closely. The model explains the data, so the numbers have a meaning.' },
    interpret: {
      what: 'First we read the result together. Then you answer six questions, and after that you receive your report.',
      why: 'Numbers alone are not a conclusion. They must tell us something about the drug and its target: how many molecules bind, how strong the binding is, and which forces hold them together. A good scientist also asks whether the data are good enough to be trusted.',
      act: [['Answer the questions.', 'After every answer, you hear a short explanation.'], ['Read your report.', 'It compares your values with a published study, in which 14 laboratories took part.']],
      done: 'Well done. You have described how a drug binds to its target, with numbers that other scientists can check.' },
    cleanup: {
      what: 'We return the injector to its holder, wash the sample cell immediately, and throw the gloves into the laboratory waste.',
      why: 'Protein that dries in the cell sticks to the wall like glue, and is very hard to remove. The next experiment would then start with a dirty cell and a drifting baseline. Used gloves carry traces of everything you touched, so they never leave the laboratory.',
      act: [['Return the injector to its holder.', 'There, the needle is protected from bending.'], ['Press Wash on the screen.', 'We wash immediately, while the protein is still dissolved.'], ['Throw the gloves into the laboratory waste.', 'Then wash your hands.']],
      done: 'The calorimeter is clean, and ready for the next student. Congratulations, you have completed a full ITC experiment.' }
  },
  more: {
    run1: ['Now the peaks are large.', 'There is a lot of free enzyme, and almost every inhibitor molecule finds an empty site. So every injection gives nearly the same heat.'],
    run3: ['The enzyme is saturated.', 'All sites are full, and the inhibitor that enters now has nothing to bind to. The small peaks that remain are the heat of dilution.'],
    read_n: ['The number of sites, n', 'n is close to 1. One inhibitor molecule binds to one enzyme molecule. A value a little below 1 is normal, because a small part of the enzyme is not active.'],
    read_kd: ['The strength of binding, KD', 'KD is close to 1 µM. At this concentration of free inhibitor, half of the enzyme is occupied. The smaller this number, the stronger the binding. Many good drugs reach the nanomolar range.'],
    read_dh: ['The heat of binding, ΔH', 'ΔH is negative, about {−10 kcal/mol|minus ten kilocalories per mole}. Binding releases heat, because new bonds are formed. The nitrogen of the sulfonamide binds the zinc ion, and hydrogen bonds hold the inhibitor in its place.'],
    read_dg: ['The balance, ΔG and −TΔS', 'ΔG is the sum of the two parts. The term −TΔS is positive. So entropy works against the binding, because the inhibitor loses its freedom to move. Enthalpy drives the binding.'],
    go_safety: ['', 'Let us begin with safety. Follow the glowing marker on the floor.'],
    go_screen: ['', 'Next, we go to the control computer.'],
    go_prep: ['', 'Next, we go to the sample preparation bench. Follow the glowing marker on the floor.'],
    go_itc: ['', 'Next, we go to the calorimeter.'],
    end: ['What you have learned', 'You prepared two matched samples, loaded the calorimeter without bubbles, and measured the heat of every injection. Then you turned it into n, KD and ΔH. Now try the practice mode. There you work alone, and you see in your own data what every mistake does.']
  }
};
