"use strict";

const boardSize = 5;
const start = 12;
const startingBlockers = [7, 10, 14, 17];
const exits = new Set([0, 4, 20, 24]);
const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

const board = document.querySelector("#board");
const status = document.querySelector("#status");
const restart = document.querySelector("#restart");
const trivia = document.querySelector("#trivia");
const question = document.querySelector("#question");
const answers = document.querySelector("#answers");
const moves = document.querySelector("#moves");
const correct = document.querySelector("#correct");
const wrong = document.querySelector("#wrong");
const score = document.querySelector("#score");

let questionBank = [];
let round;

const squares = Array.from({ length: boardSize ** 2 }, (_, position) => {
    const square = document.createElement("button");
    square.type = "button";
    square.className = "square";
    square.addEventListener("click", () => moveKing(position));
    board.append(square);
    return square;
});

function availableMoves() {
    const destinations = new Set();
    if (!round || round.pendingMove || round.escaped) return destinations;

    const row = Math.floor(round.king / boardSize);
    const column = round.king % boardSize;
    for (const [rowStep, columnStep] of directions) {
        let nextRow = row + rowStep;
        let nextColumn = column + columnStep;
        while (nextRow >= 0 && nextRow < boardSize && nextColumn >= 0 && nextColumn < boardSize) {
            const destination = nextRow * boardSize + nextColumn;
            if (round.blockers.has(destination)) break;
            destinations.add(destination);
            nextRow += rowStep;
            nextColumn += columnStep;
        }
    }
    return destinations;
}

function render() {
    const destinations = availableMoves();
    const king = round?.pendingMove?.destination ?? round?.king ?? start;
    squares.forEach((square, position) => {
        let kind = "open";
        let symbol = "";
        if (round ? round.blockers.has(position) : startingBlockers.includes(position)) {
            kind = "blocker";
            symbol = "■";
        } else if (exits.has(position)) {
            kind = "exit";
            symbol = "↗";
        }

        const isKing = position === king;
        const canMove = destinations.has(position);
        const coordinate = String.fromCharCode(65 + position % boardSize) + (Math.floor(position / boardSize) + 1);
        square.dataset.kind = kind;
        square.dataset.king = String(isKing);
        square.textContent = isKing ? "♔" : symbol;
        square.setAttribute("aria-label", `${coordinate}, ${isKing ? "king, " : ""}${kind}`);
        square.setAttribute("aria-disabled", String(!canMove));
        square.tabIndex = canMove ? 0 : -1;
    });

    moves.textContent = round?.moves ?? 0;
    correct.textContent = round?.correct ?? 0;
    wrong.textContent = round?.wrong ?? 0;
    score.textContent = round
        ? 25 * round.correct + (round.escaped ? 50 : 0)
        : 0;
}

function moveKing(destination) {
    if (!availableMoves().has(destination)) return;

    if (round.remainingQuestions.length === 0) {
        round.remainingQuestions = [...questionBank];
    }
    const index = Math.floor(Math.random() * round.remainingQuestions.length);
    const [drawnQuestion] = round.remainingQuestions.splice(index, 1);
    round.pendingMove = { destination, question: drawnQuestion };
    status.textContent = "Answer the question to complete your move.";
    render();
    showQuestion(drawnQuestion);
}

function showQuestion(currentQuestion) {
    question.textContent = currentQuestion.question;
    answers.replaceChildren();
    currentQuestion.choices.forEach((choice, index) => {
        const answer = document.createElement("button");
        answer.type = "button";
        answer.textContent = choice;
        answer.addEventListener("click", () => submitAnswer(index));
        answers.append(answer);
    });
    trivia.hidden = false;
    answers.firstElementChild.focus();
}

function submitAnswer(index) {
    const { destination, question: currentQuestion } = round.pendingMove;
    round.pendingMove = null;
    trivia.hidden = true;
    answers.replaceChildren();

    if (index === currentQuestion.correctIndex) {
        round.correct += 1;
        round.moves += 1;
        round.king = destination;
        round.escaped = exits.has(destination);
        status.textContent = round.escaped
            ? `The king escaped in ${round.moves} moves! Restart to play again.`
            : "Correct! Choose another highlighted square.";
    } else {
        round.wrong += 1;
        round.blockers.add(destination);
        status.textContent = availableMoves().size === 0
            ? "The square is blocked and the king has no moves left. You lose! Restart to try again."
            : "Incorrect. The square is blocked and the king returned to his previous square.";
    }
    render();
    squares[round.king].focus();
}

function startRound() {
    round = {
        king: start,
        moves: 0,
        correct: 0,
        wrong: 0,
        escaped: false,
        blockers: new Set(startingBlockers),
        pendingMove: null,
        remainingQuestions: [...questionBank]
    };
    trivia.hidden = true;
    answers.replaceChildren();
    status.textContent = "Choose a highlighted square to move the king.";
    render();
}

function validQuestion(item) {
    return item && typeof item.question === "string" && item.question.trim() &&
        Array.isArray(item.choices) && item.choices.length >= 2 &&
        item.choices.every(choice => typeof choice === "string" && choice.trim()) &&
        Number.isInteger(item.correctIndex) && item.correctIndex >= 0 &&
        item.correctIndex < item.choices.length;
}

async function loadTrivia() {
    restart.disabled = true;
    status.textContent = "Loading trivia…";
    try {
        const response = await fetch("trivia.json");
        if (!response.ok) throw new Error(`Trivia request failed (${response.status})`);
        const data = await response.json();
        if (!Array.isArray(data) || data.length === 0 || !data.every(validQuestion)) {
            throw new Error("Invalid trivia question format");
        }
        questionBank = data;
    } catch {
        status.textContent = location.protocol === "file:"
            ? "Open this page from a web server so it can load trivia.json."
            : "Could not load trivia.json. Check the question file and choose Retry.";
        restart.textContent = "Retry";
        restart.disabled = false;
        return;
    }

    restart.textContent = "Restart";
    restart.disabled = false;
    startRound();
}

restart.addEventListener("click", () => {
    if (questionBank.length) {
        startRound();
        squares[start].focus();
    } else {
        loadTrivia();
    }
});

render();
loadTrivia();
