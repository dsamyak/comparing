import seedrandom from 'seedrandom';

export function createQuestionEngine(seed = Date.now()) {
  const rng = seedrandom(seed);
  return {
    randomInt: (min, max) => Math.floor(rng() * (max - min + 1)) + min,
    randomChoice: (arr) => arr[Math.floor(rng() * arr.length)],
    shuffle: (arr) => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

function levelRange(level) {
  const ranges = [
    { min: 10,   max: 500  }, // Level 1
    { min: 100,  max: 999  }, // Level 2
    { min: 1000, max: 2000 }, // Level 3
    { min: 2001, max: 4000 }, // Level 4
    { min: 4001, max: 5500 }, // Level 5
    { min: 5501, max: 7000 }, // Level 6
    { min: 7001, max: 8500 }, // Level 7
    { min: 8501, max: 9999 }, // Level 8
    { min: 1000, max: 9999 }, // Level 9
    { min: 1000, max: 9999 }, // Level 10
  ];
  return ranges[Math.min(Math.max(level - 1, 0), ranges.length - 1)];
}

function generateUniqueNumbers(count, range, engine) {
  const nums = new Set();
  while (nums.size < count) {
    nums.add(engine.randomInt(range.min, range.max));
  }
  return Array.from(nums);
}

// Type 1: Binary Compare
export function generateBinaryCompare(level, engine) {
  const range = levelRange(level);
  const [a, b] = generateUniqueNumbers(2, range, engine);
  const big = Math.max(a, b).toLocaleString();
  const small = Math.min(a, b).toLocaleString();
  return {
    type: 'binary_compare',
    question: `Compare these two numbers: ${a.toLocaleString()} and ${b.toLocaleString()}`,
    numA: a,
    numB: b,
    answer: a > b ? '>' : '<',
    options: ['<', '>', '='],
    explanation: `${big} is greater than ${small} when we compare from the highest place value!`,
  };
}

// Type 2: Order Set
export function generateOrderSet(level, engine) {
  const range = levelRange(level);
  const count = level === 3 ? 5 : level === 2 ? 4 : 3;
  const direction = engine.randomChoice(['ascending', 'descending']);
  const nums = generateUniqueNumbers(count, range, engine);
  const answerArr = direction === 'ascending' ? [...nums].sort((a, b) => a - b) : [...nums].sort((a, b) => b - a);
  const reverseArr = direction === 'ascending' ? [...nums].sort((a, b) => b - a) : [...nums].sort((a, b) => a - b);

  const formatList = (arr) => arr.map(n => n.toLocaleString()).join('  •  ');
  const correctAnswer = formatList(answerArr);

  const optionsSet = new Set([correctAnswer, formatList(reverseArr)]);
  let guard = 0;
  while (optionsSet.size < 3 && guard < 20) {
    guard++;
    optionsSet.add(formatList(engine.shuffle(nums)));
  }

  return {
    type: 'order_set',
    question: `Arrange these numbers from ${direction === 'ascending' ? 'least to greatest' : 'greatest to least'}:\n${formatList(nums)}`,
    answer: correctAnswer,
    options: engine.shuffle(Array.from(optionsSet)),
    explanation: `Compare the highest place value first, then move right (${direction === 'ascending' ? 'smallest to largest' : 'largest to smallest'}).`,
  };
}

// Type 3: Word Problem
export function generateWordProblem(level, engine) {
  const names = ['John', 'Sarah', 'Mike', 'Priya', 'Lena', 'Omar', 'Aiko', 'Carlos', 'Emma', 'Ravi'];
  const [nameA, nameB] = engine.shuffle(names).slice(0, 2);
  const range = levelRange(level);
  const [a, b] = generateUniqueNumbers(2, range, engine);
  const templates = [
    `${nameA} has ${a.toLocaleString()} space credits. ${nameB} has ${b.toLocaleString()} space credits. Who has more?`,
    `${nameA}'s rocket flew ${a.toLocaleString()} miles. ${nameB}'s rocket flew ${b.toLocaleString()} miles. Which rocket flew further?`,
    `${nameA} collected ${a.toLocaleString()} star gems. ${nameB} collected ${b.toLocaleString()} star gems. Who has the bigger collection?`,
  ];
  const q = engine.randomChoice(templates);
  const answer = a > b ? nameA : nameB;
  const big = Math.max(a, b).toLocaleString();
  const small = Math.min(a, b).toLocaleString();
  return {
    type: 'word_problem',
    question: q,
    answer,
    options: engine.shuffle([nameA, nameB, 'They are equal']),
    explanation: `${answer} has ${big}, which is greater than ${small}!`,
  };
}

export function generateQuestion(level, seed) {
  const engine = createQuestionEngine(seed || Date.now());
  const r = engine.randomInt(1, 100);

  if (level <= 2) {
    return r < 80 ? generateBinaryCompare(level, engine) : generateWordProblem(level, engine);
  } else if (level <= 5) {
    if (r < 50) return generateBinaryCompare(level, engine);
    else if (r < 80) return generateOrderSet(level, engine);
    else return generateWordProblem(level, engine);
  } else {
    if (r < 30) return generateBinaryCompare(level, engine);
    else if (r < 70) return generateOrderSet(level, engine);
    else return generateWordProblem(level, engine);
  }
}

export function generateSessionQuestions(totalWorlds = 10) {
  const questions = [];
  for (let w = 0; w < totalWorlds; w++) {
    const level = w + 1;
    for (let i = 0; i < 10; i++) {
      const q = generateQuestion(level, Date.now() + w * 100 + i);
      q.world = w;
      questions.push(q);
    }
  }
  return questions;
}
