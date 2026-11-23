"use strict";

const boardSize = 5;
const start = 12;
const blockers = new Set([7, 10, 14, 17]);
const checkpoints = new Set([1, 11, 13, 23]);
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
    if (!round || round.activeQuestion || round.escaped) return destinations;

    const row = Math.floor(round.king / boardSize);
    const column = round.king % boardSize;
    for (const [rowStep, columnStep] of directions) {
        let nextRow = row + rowStep;
        let nextColumn = column + columnStep;
        while (nextRow >= 0 && nextRow < boardSize && nextColumn >= 0 && nextColumn < boardSize) {
            const destination = nextRow * boardSize + nextColumn;
            if (blockers.has(destination)) break;
            destinations.add(destination);
            nextRow += rowStep;
            nextColumn += columnStep;
        }
    }
    return destinations;
}

function render() {
    const destinations = availableMoves();
    const king = round?.king ?? start;
    squares.forEach((square, position) => {
        let kind = "open";
        let symbol = "";
        if (blockers.has(position)) {
            kind = "blocker";
            symbol = "■";
        } else if (exits.has(position)) {
            kind = "exit";
            symbol = "↗";
        } else if (checkpoints.has(position)) {
            const cleared = round?.cleared.has(position);
            kind = cleared ? "cleared" : "checkpoint";
            symbol = cleared ? "✓" : "?";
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
        ? Math.max(0, 25 * round.correct - 5 * round.wrong + (round.escaped ? 50 : 0))
        : 0;
}

function moveKing(destination) {
    if (!availableMoves().has(destination)) return;

    round.king = destination;
    round.moves += 1;
    if (exits.has(destination)) {
        round.escaped = true;
        status.textContent = `The king escaped in ${round.moves} moves! Restart to play again.`;
    } else if (checkpoints.has(destination) && !round.cleared.has(destination)) {
        if (round.remainingQuestions.length === 0) {
            round.remainingQuestions = [...questionBank];
        }
        const index = Math.floor(Math.random() * round.remainingQuestions.length);
        [round.activeQuestion] = round.remainingQuestions.splice(index, 1);
        showQuestion();
        status.textContent = "Answer the checkpoint question to move again.";
    } else {
        status.textContent = "Choose another highlighted square.";
    }
    render();
}

function showQuestion() {
    const currentQuestion = round.activeQuestion;
    question.textContent = currentQuestion.question;
    answers.replaceChildren();
    currentQuestion.choices.forEach((choice, index) => {
        const answer = document.createElement("button");
        answer.type = "button";
        answer.textContent = choice;
        answer.addEventListener("click", () => submitAnswer(index, answer));
        answers.append(answer);
    });
    trivia.hidden = false;
    answers.firstElementChild.focus();
}

function submitAnswer(index, answer) {
    if (index === round.activeQuestion.correctIndex) {
        round.correct += 1;
        round.cleared.add(round.king);
        round.activeQuestion = null;
        trivia.hidden = true;
        answers.replaceChildren();
        status.textContent = "Correct! Choose a highlighted square to continue.";
        render();
        squares[round.king].focus();
    } else {
        round.wrong += 1;
        answer.disabled = true;
        status.textContent = `“${answer.textContent}” is incorrect. Try again.`;
        render();
        answers.querySelector("button:not(:disabled)").focus();
    }
}

function startRound() {
    round = {
        king: start,
        moves: 0,
        correct: 0,
        wrong: 0,
        escaped: false,
        cleared: new Set(),
        activeQuestion: null,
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
