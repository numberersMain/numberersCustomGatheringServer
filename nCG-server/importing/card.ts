import { XMLParser } from "fast-xml-parser";
import { instance } from "../persistance/persistance.ts";
import { Card, cardExists, OfficialCard } from "../types/card.ts";
import { OfficialSet, type Set } from "../types/set.ts";
import { cardExistsOfficially, loadCardFromScryfall } from "../web/index.ts";
import { setFrom } from "./set.ts";


export async function cardFrom(set: string, cardNumber: string): Promise<Card> {
    if (cardExists(set, cardNumber)) { // Set found in list of existing sets; no web call needed
        return instance.loadCard(set, cardNumber);
    } else if (await cardExistsOfficially(set, cardNumber)) { // See if official/custom; if official load from scryfall
        return (await loadCardFromScryfall(set, cardNumber)).persist();
    } else { // Set not official and not in local list; create new custom set
        return (new Card(set, cardNumber)).persist();
    }
}

export async function importCardsForOfficialSet(set: string): Promise<OfficialCard[]> {
    const setObject:any = await setFrom(set);
    const cards:OfficialCard[] = [];
    for (let cardNumber = 1; cardNumber <= setObject.printSize; cardNumber++) {
        const card:any = await cardFrom(set, cardNumber.toString());
        cards.push(card);
        await new Promise(resolve => setTimeout(resolve, 500));
    }
    return cards;
}

export async function importCardsForCustomSet(set: string, cardsXml:string): Promise<Card[]> {
    const parser = new XMLParser();
    const json = parser.parse(cardsXml);
    const jsonCards = json.spoiler.card;
    const cards:Card[] = [];
    for (const cardJson of jsonCards) {
        const card = new Card(set, cardJson.number);
        card.artist = cardJson.illustrator;
        card.colorIdentity = calculateColorIdentity(cardJson.cost, cardJson.rules);
        card.colors = calculateColors(cardJson.cost);
        card.power = cardJson.stats.power;
        card.toughness = cardJson.stats.toughness;
        card.flavorText = cardJson.flavor;
        card.manaCost = cardJson.cost;
        card.manaValue = calculateManaValue(cardJson.cost);
        card.name = cardJson.name;
        card.oracleText = cardJson.rules;
        card.typeLine = calculateTypeLine(cardJson.type);
        if (card.typeLine.includes("Token")) {
            // card is token so add T to card number
            card.cardNumber += "T";
        }
        instance.storeCard(card.set, card.cardNumber, card);
        cards.push(card);
    }
    return cards;
}

function calculateColorIdentity(cost: string, rules: string): string {
    cost = String(cost);
    var colors:string = "";
    if (cost.includes("W") || /W[^a-z]/.test(rules)) colors += "W";
    if (cost.includes("U") || /U[^a-z]/.test(rules)) colors += "U";
    if (cost.includes("B") || /B[^a-z]/.test(rules)) colors += "B";
    if (cost.includes("R") || /R[^a-z]/.test(rules)) colors += "R";
    if (cost.includes("G") || /G[^a-z]/.test(rules)) colors += "G";
    return colors;
}

function calculateColors(cost: string): string {
    cost = String(cost);
    var colors:string = "";
    if (cost.includes("W")) colors += "W";
    if (cost.includes("U")) colors += "U";
    if (cost.includes("B")) colors += "B";
    if (cost.includes("R")) colors += "R";
    if (cost.includes("G")) colors += "G";
    return colors;
}

function calculateManaValue(cost: string): number {
    cost = String(cost);
    var mv:number = 0;
    const regexMatches:string[]|null = cost.match(/(\d*)([WUBRGC]*)/);
    mv = regexMatches ? Number(regexMatches[1]) : 0;
    mv += regexMatches != null && regexMatches[2] ? regexMatches[2].length : 0;
    return mv;
}

function calculateTypeLine(type: {supertype:string, subtype:string}): string {
    return type.supertype + ((type.supertype && type.subtype) ? " - " : "") + type.subtype;
}

