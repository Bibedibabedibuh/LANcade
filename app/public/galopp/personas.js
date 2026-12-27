export const personas=[
  ['mix','Abwechslung','Mixed'],
  ['sprinter','Sprinterin','Sprinter'],
  ['tactics','Taktikerin','Tactician'],
  ['fighter','Domina','Aggressor'],
  ['precise','Perfektionistin','Perfectionist'],
  ['jumper','Springerin','Jumper'],
  ['chaos','Chaotin','Wildcard'],
  ['steady','Ausdauernde','Endurance'],
  ['late','Spätzünderin','Late bloomer']
]
export const personaLabel=(key,en)=>personas.find(([id])=>id===key)?.[en?2:1]
