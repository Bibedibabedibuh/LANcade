// Skin order is shared by the lobby, world, results and private atlas builder.
export const characters=['Mario','Luigi','Peach','Yoshi','Toad','Wario','Donkey Kong','Rosalina','Koopa Troopa','Vivian','Birdo','Daisy','Kirby','Captain Toad','Toadsworth','Waluigi','Tails','Sonic','Wario Classic']

// The imported sheets include a separate loose cape or custom cape palette.
export const customCape=id=>['Peach','Daisy','Toad','Yoshi','Wario','Rosalina','Vivian','Birdo','Kirby','Tails','Captain Toad','Toadsworth','Sonic'].includes(characters[id])
