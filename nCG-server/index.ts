import express, { type Express, type Request, type Response } from 'express';
import { importSetFromMSE, setFrom as setFrom } from "./importing/set.ts";
import { deepReducedCopyCard, type CardIdentity } from './types/card.ts';
import { cardFrom, importCardsForCustomSet, importCardsForOfficialSet } from "./importing/card.ts";
import { searchByCSVLine } from "./importing/tappedOut.ts";
import { searchByTappedOutLine } from "./importing/tappedOut.ts";
import { instance } from './persistance/persistance.ts';
import { importDeckFromCSV } from "./importing/deck.ts";
import swaggerUi from 'swagger-ui-express';
import swaggerJsdoc from 'swagger-jsdoc';
import { authMiddleware, registerLogIn, registerRegisterUser } from './auth.ts';
import { Deck, type DeckZone } from './types/deck.ts';

const app: Express = express();

app.use(express.json());
registerRegisterUser(app);
registerLogIn(app);

app.use(express.text({type: "text/csv"}));
app.use(express.raw({type: "image/png", limit: "400kb"}));
app.use(express.raw({type: "application/zip", limit: "100mb"}));
app.use(express.text({type: "text/xml", limit: "100mb"}));

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerJsdoc({
  failOnErrors: true, // Whether or not to throw when parsing errors. Defaults to false.
  definition: {
    openapi: '3.0.1',
    info: {
      title: 'nCGServer Swagger UI',
      version: '1.0.0',
    },
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT"
        }
      }
    },
    security: [{
      bearerAuth: []
    }]
  },
  apis: ['./index.ts', './nCG-server/index.ts']
})));

/**
 * @openapi
 * /:
 *   get:
 *     description: Hello World
 *     summary: Hello World
 *     responses:
 *       200:
 *         description: Returns hello world.
 */
app.get('/', (req: Request, res: Response) => {
  res.send('Hello World!');
});

/**
 * @openapi
 * /set/{code}:
 *   get:
 *     description: Set
 *     summary: Set
 *     parameters:
 *       - in: path
 *         name: code
 *         required: true
 *         description: Set code
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns set metadata
 */
app.get('/set/:code', authMiddleware, async (req: Request<{code:string}>, res: Response) => {
    const code:string = req.params.code;
  res.json(await setFrom(code));
});
/**
 * @openapi
 * /set:
 *   get:
 *     description: List of Sets
 *     summary: List of Sets
 *     responses:
 *       200:
 *         description: Returns set metadata
 */
app.get('/set', authMiddleware, async (req: Request, res: Response) => {
  res.json(instance.listSets());
});

/**
 * @openapi
 * /card/set/{set}/{cardNumber}:
 *   get:
 *     description: Card
 *     summary: Card; loaded from scryfall if not present in storage
 *     parameters:
 *       - in: path
 *         name: set
 *         required: true
 *         description: Set code
 *         schema:
 *           type: string
 *       - in: path
 *         name: cardNumber
 *         required: true
 *         description: Collectors number of card
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns card metadata
 */
app.get('/card/set/:set/:cardNumber', authMiddleware, async (req: Request<{set:string, cardNumber:string}>, res: Response) => {
    const set:string = req.params.set;
    const cardNumber:string = req.params.cardNumber;
  res.json(await cardFrom(set, cardNumber));
});

/**
 * @openapi
 * /card/to/{tol}:
 *   get:
 *     description: Card via TappedOut line
 *     summary: Card; loaded from scryfall if not present in storage
 *     parameters:
 *       - in: path
 *         name: tol
 *         required: true
 *         description: Line from a TappedOut deck list
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns card metadata
 */
app.get('/card/to/:tol', authMiddleware, async (req: Request<{tol:string}>, res: Response) => {
    const tol:string = req.params.tol;
  res.json(await searchByTappedOutLine(tol));
});
/**
 * @openapi
 * /card/csv/{csv}:
 *   get:
 *     description: Card via CSV line
 *     summary: Card; loaded from scryfall if not present in storage
 *     parameters:
 *       - in: path
 *         name: csv
 *         required: true
 *         description: Line from a TappedOut csv export
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns card metadata
 */
app.get('/card/csv/:csv', authMiddleware, async (req: Request<{csv:string}>, res: Response) => {
    const csv:string = req.params.csv;
  res.json(await searchByCSVLine(csv));
});
/**
 * @openapi
 * /card/set/{set}:
 *   get:
 *     description: List of Cards in Set
 *     summary: List of Cards present in storage for set
 *     parameters:
 *       - in: path
 *         name: set
 *         required: true
 *         description: Set code
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns set metadata
 */
app.get('/card/set/:set', authMiddleware, async (req: Request<{set:string}>, res: Response) => {
  res.json(instance.listCardsInSet(req.params.set));
});

/**
 * @openapi
 * /cards/import/csv:
 *   post:
 *     description: Import Cards From Scryfall via CSV
 *     summary: Cards; loaded from scryfall if not present in storage
 *     requestBody:
 *       required: true
 *       content:
 *         text/csv:
 *           schema:
 *             type: string
 *     responses:
 *       200:
 *         description: Returns loaded cards
 */
app.post('/cards/import/csv', authMiddleware, async (req: Request, res: Response) => {
  const csv:string = req.body;
    const cards:CardIdentity[] = [];
    const csvLines:string[] = csv.split("\n");
    for (var csvLine of csvLines) {
      if (csvLine.length != 0 && csvLine != "Board,Qty,Name,Printing,Foil,Alter,Signed,Condition,Language,Commander") {
        cards.push((await searchByCSVLine(csvLine)).card.card);
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
  res.json(cards);
});

/**
 * @openapi
 * /cards/search/{n}/{o}/{t}/{c}:
 *   get:
 *     description: Search cards within the system
 *     summary: Cards
 *     parameters:
 *       - in: path
 *         name: n
 *         required: true
 *         description: text to find in name line
 *         schema:
 *           type: string
 *       - in: path
 *         name: o
 *         required: true
 *         description: text to find in oracle text
 *         schema:
 *           type: string
 *       - in: path
 *         name: t
 *         required: true
 *         description: text to find in type line
 *         schema:
 *           type: string
 *       - in: path
 *         name: c
 *         required: true
 *         description: colors to limit the search to. "WUBRG" for empty filter, "RG" if no blue black or green cards, and so on.
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns loaded cards
 */
app.get('/cards/search/:n/:o/:t/:c', authMiddleware, async (req: Request<{n:string, o:string, t:string, c:string}>, res: Response) => {
  const cards:CardIdentity[] = instance.searchCard(req.params.n, req.params.o, req.params.t, req.params.c);
  res.json(cards);
});

/**
 * @openapi
 * /deck/import/csv/{name}:
 *   post:
 *     description: Import Deck via CSV
 *     summary: Cards; loaded from scryfall if not present in storage
 *     requestBody:
 *       required: true
 *       content:
 *         text/csv:
 *           schema:
 *             type: string
 *     parameters:
 *       - in: path
 *         name: name
 *         required: true
 *         description: Deck name
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns deck metadata
 */
app.post('/deck/import/csv/:name', authMiddleware, async (req: Request<{name:string}>, res: Response) => {
  const csv:string = req.body;
    const deck = await importDeckFromCSV(csv, req.params.name);
  res.json(deck);
});

/**
 * @openapi
 * /deck/create/{name}:
 *   post:
 *     description: Create empty deck with name
 *     summary: Deck
 *     parameters:
 *       - in: path
 *         name: name
 *         required: true
 *         description: Deck name
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns deck metadata
 */
app.post('/deck/create/:name', authMiddleware, async (req: Request<{name:string}>, res: Response) => {
  const csv:string = req.body;
    const deck = instance.storeDeck(new Deck(encodeURI(req.params.name)));
  res.json(deck);
});

/**
 * @openapi
 * /set/mse:
 *   post:
 *     description: Import Custom Set
 *     summary: Import set made in MSE
 *     requestBody:
 *       required: true
 *       content:
 *         application/zip:
 *           schema:
 *             type: string
 *     responses:
 *       200:
 *         description: Returns set metadata
 */
app.post('/set/mse', authMiddleware, async (req: Request, res: Response) => {
  const set = await importSetFromMSE(req.body);
  res.json(set);
});
/**
 * @openapi
 * /set/mse/cards/{code}:
 *   post:
 *     description: Import Cards for Custom Set
 *     summary: Import XML Export from MSE
 *     requestBody:
 *       required: true
 *       content:
 *         text/xml:
 *           schema:
 *             type: string
 *     parameters:
 *       - in: path
 *         name: code
 *         required: true
 *         description: Set code
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns cards metadata
 */
app.post('/set/mse/cards/:code', authMiddleware, async (req: Request<{code:string}>, res: Response) => {
  const cards = await importCardsForCustomSet(req.params.code, req.body);
  res.json(cards);
});
/**
 * @openapi
 * /set/to/{code}/cards:
 *   post:
 *     description: Import Cards for Custom Set
 *     summary: Import Cards; loaded from scryfall if not present in storage
 *     parameters:
 *       - in: path
 *         name: code
 *         required: true
 *         description: Set code
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns cards metadata
 */
app.post('/set/to/:code/cards', authMiddleware, async (req: Request<{code:string}>, res: Response) => {
  const cards = await importCardsForOfficialSet(req.params.code);
  res.json(cards);
});

/**
 * @openapi
 * /deck/{id}/card/set/{set}/{card}/add/{amount}/{zone}:
 *   post:
 *     description: Adds card to deck
 *     summary: Adds card to deck
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: deck id
 *         schema:
 *           type: string
 *       - in: path
 *         name: set
 *         required: true
 *         description: Set code
 *         schema:
 *           type: string
 *       - in: path
 *         name: card
 *         required: true
 *         description: Collectors number
 *         schema:
 *           type: string
 *       - in: path
 *         name: amount
 *         required: true
 *         description: Amount of cards to add
 *         schema:
 *           type: number
 *       - in: path
 *         name: zone
 *         required: true
 *         description: Which zone to add cards to; must be one of "main", "side", "cmdr", "cmp"
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns deck metadata
 */
app.post('/deck/:id/card/set/:set/:card/add/:amount/:zone', authMiddleware, async (req: Request<{id:string, set:string, card:string, amount:number, zone:DeckZone}>, res: Response) => {
  const deck = instance.addCardToDeck(req.params.id, {card: deepReducedCopyCard(instance.loadCard(req.params.set, req.params.card)), amount: Number(req.params.amount)}, req.params.zone);
  res.json(deck);
});


/**
 * @openapi
 * /deck/{id}/card/set/{set}/{card}/delete/{amount}/{zone}:
 *   delete:
 *     description: Adds card to deck
 *     summary: Adds card to deck
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: deck id
 *         schema:
 *           type: string
 *       - in: path
 *         name: set
 *         required: true
 *         description: Set code
 *         schema:
 *           type: string
 *       - in: path
 *         name: card
 *         required: true
 *         description: Collectors number
 *         schema:
 *           type: string
 *       - in: path
 *         name: amount
 *         required: true
 *         description: Amount of cards to add
 *         schema:
 *           type: number
 *       - in: path
 *         name: zone
 *         required: true
 *         description: Which zone to add cards to; must be one of "main", "side", "cmdr", "cmp"
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns deck metadata
 */
app.delete('/deck/:id/card/set/:set/:card/delete/:amount/:zone', authMiddleware, async (req: Request<{id:string, set:string, card:string, amount:number, zone:DeckZone}>, res: Response) => {
  const deck = instance.deleteDeckCard(req.params.id, {card: deepReducedCopyCard(instance.loadCard(req.params.set, req.params.card)), amount: Number(req.params.amount)}, req.params.zone);
  res.json(deck);
});

/**
 * @openapi
 * /deck/id/{id}:
 *   get:
 *     description: Deck
 *     summary: Deck
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: Deck id
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns deck metadata
 */
app.get('/deck/id/:id', authMiddleware, async (req: Request<{id:string}>, res: Response) => {
    const id:string = req.params.id;
    if (instance.existsDeck(id))
      res.json(instance.loadDeck(id));
    else {
      res.status(404);
      res.send("Deck not found");
    }
});
/**
 * @openapi
 * /deck:
 *   get:
 *     description: List of Decks
 *     summary: List of Decks
 *     responses:
 *       200:
 *         description: Returns deck metadata
 */
app.get('/deck', authMiddleware, async (req: Request, res: Response) => {
  res.json(instance.listDecks());
});

/**
 * @openapi
 * /card/set/{set}/{cardNumber}/image:
 *   get:
 *     description: Card Image
 *     summary: Card Image; Loaded from Scryfall if not present in storage
 *     parameters:
 *       - in: path
 *         name: set
 *         required: true
 *         description: Set code
 *         schema:
 *           type: string
 *       - in: path
 *         name: cardNumber
 *         required: true
 *         description: Collectors number of card
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Returns card image
 */
app.get('/card/set/:set/:cardNumber/image', async (req: Request<{set:string, cardNumber:string}>, res: Response) => {
  res.type("image/png");
  res.send((await instance.loadImage(req.params.set, req.params.cardNumber)));
}); // NO AUTH MIDDLEWARE FOR IMAGE GET
/**
 * @openapi
 * /card/set/{set}/{cardNumber}/image:
 *   post:
 *     description: Card Image
 *     summary: Card Image
 *     parameters:
 *       - in: path
 *         name: set
 *         required: true
 *         description: Set code
 *         schema:
 *           type: string
 *       - in: path
 *         name: cardNumber
 *         required: true
 *         description: Collectors number of card
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         image/png:
 *           schema:
 *             type: buffer
 *     responses:
 *       200:
 *         description: Returns card image
 */
app.post('/card/set/:set/:cardNumber/image', authMiddleware, async (req: Request<{set:string, cardNumber:string}>, res: Response) => {
  res.type("image/png");
  res.send(instance.storeImage(req.params.set, req.params.cardNumber, req.body));
});



app.listen(3001);
