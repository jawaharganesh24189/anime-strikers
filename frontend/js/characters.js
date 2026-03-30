export const CHARACTERS = [
  {
    id: 0, name: "Luffy", fullName: "Monkey D. Luffy", anime: "One Piece", position: "Forward",
    stats: { speed: 8, power: 9, technique: 5, stamina: 9 },
    special: { name: "Gear Second Strike", description: "Next shot ignores goalkeeper and bounces off walls once" },
    colors: { primary: "#D92323", secondary: "#1A5CDB" }
  },
  {
    id: 1, name: "Naruto", fullName: "Naruto Uzumaki", anime: "Naruto", position: "Forward",
    stats: { speed: 9, power: 6, technique: 8, stamina: 7 },
    special: { name: "Shadow Clone Dribble", description: "Decoys confuse defenders for 4 seconds" },
    colors: { primary: "#FF8C00", secondary: "#2ECC71" }
  },
  {
    id: 2, name: "Ichigo", fullName: "Ichigo Kurosaki", anime: "Bleach", position: "Forward",
    stats: { speed: 9, power: 8, technique: 6, stamina: 6 },
    special: { name: "Getsuga Cannon", description: "Long-range shot that accelerates mid-flight" },
    colors: { primary: "#C0392B", secondary: "#1C1C1C" }
  },
  {
    id: 3, name: "Tanjiro", fullName: "Tanjiro Kamado", anime: "Demon Slayer", position: "Forward",
    stats: { speed: 7, power: 6, technique: 9, stamina: 8 },
    special: { name: "Water Breathing Flow", description: "Perfect ball control for 2 seconds" },
    colors: { primary: "#1B8A6B", secondary: "#D4374A" }
  },
  {
    id: 4, name: "Killua", fullName: "Killua Zoldyck", anime: "Hunter x Hunter", position: "Midfielder",
    stats: { speed: 10, power: 4, technique: 9, stamina: 6 },
    special: { name: "Godspeed Intercept", description: "Auto-steal within 2m radius at full sprint" },
    colors: { primary: "#5B6DCD", secondary: "#E8E8E8" }
  },
  {
    id: 5, name: "Todoroki", fullName: "Todoroki Shoto", anime: "My Hero Academia", position: "Midfielder",
    stats: { speed: 6, power: 7, technique: 8, stamina: 7 },
    special: { name: "Flashfreeze Heatwave", description: "Slows opponents by 40% in zone for 5s" },
    colors: { primary: "#2ECCFA", secondary: "#E74C3C" }
  },
  {
    id: 6, name: "Spike", fullName: "Spike Spiegel", anime: "Cowboy Bebop", position: "Midfielder",
    stats: { speed: 7, power: 5, technique: 10, stamina: 5 },
    special: { name: "Jeet Kune Fake", description: "Unblockable feint stuns nearest defender 1.5s" },
    colors: { primary: "#5D4037", secondary: "#FDD835" }
  },
  {
    id: 7, name: "Levi", fullName: "Levi Ackerman", anime: "Attack on Titan", position: "Midfielder",
    stats: { speed: 9, power: 5, technique: 9, stamina: 7 },
    special: { name: "Omni-Directional Press", description: "Spiral charge strips ball from any dribbler" },
    colors: { primary: "#1B5E20", secondary: "#616161" }
  },
  {
    id: 8, name: "All Might", fullName: "All Might", anime: "My Hero Academia", position: "Defender",
    stats: { speed: 5, power: 10, technique: 4, stamina: 8 },
    special: { name: "United States of Smash", description: "Cone tackle disarms all opponents and clears ball" },
    colors: { primary: "#1A237E", secondary: "#F5D020" }
  },
  {
    id: 9, name: "Guts", fullName: "Guts", anime: "Berserk", position: "Defender",
    stats: { speed: 4, power: 10, technique: 5, stamina: 10 },
    special: { name: "Dragonslayer Wall", description: "Shield zone blocks all shots and passes for 3s" },
    colors: { primary: "#212121", secondary: "#8B0000" }
  },
  {
    id: 10, name: "Alucard", fullName: "Alucard", anime: "Hellsing", position: "Defender",
    stats: { speed: 6, power: 9, technique: 6, stamina: 8 },
    special: { name: "Familiar Onslaught", description: "Shadow hounds slow ball carrier by 50% for 3s" },
    colors: { primary: "#8B0000", secondary: "#1A1A1A" }
  },
  {
    id: 11, name: "Saitama", fullName: "Saitama", anime: "One Punch Man", position: "Defender",
    stats: { speed: 5, power: 10, technique: 2, stamina: 7 },
    special: { name: "Serious Tackle", description: "Full-power clearance sends ball to furthest forward" },
    colors: { primary: "#F5F5DC", secondary: "#FFEB3B" }
  }
];

export function getCharacter(id) {
  return CHARACTERS[id] || CHARACTERS[0];
}

export function getCharacterByName(name) {
  return CHARACTERS.find(c => c.name === name) || CHARACTERS[0];
}
