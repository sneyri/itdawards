import { compileDialogues } from '../../engine/dialogues/compile.ts';
import { scenarioCharacterDialogues } from './scenario-dialogues.ts';
import type { DialogueCatalog } from '../../engine/models/dialogue.ts';

// Связующие сцены из сценария. Они запускаются событиями, а не случайными разговорами.
const npcDialogues: Record<string, DialogueCatalog> = {
    ktsuper: {
        introducedToKtsuper: {
            ...scenarioCharacterDialogues.ktsuper[0],
            from: 'player',
            when: {
                requires: {
                    event: 'sneyrIntroduceKtsuper',
                    peer: 'sneyr'
                }
            },
        },
        writeKtsuperBecausePlayerHuesos: {
            from: 'sneyr',
            text: 'Привет',
            when: {
                requires: {
                    event: 'writeKtsuperBecausePlayerHuesos',
                    peer: 'player'
                }
            },
            replies: [
                {
                    text: 'Привет',
                    replies: [
                        {
                            text: 'Короче меня тип один заебал |\\ я не обиделся |\\ но хочу прикол устроить |\\ напиши ему то что его забанят сейчас [giveContact: "player"]',
                            replies: [
                                {
                                    text: 'ладно😔'
                                }
                            ],
                        },
                    ],
                },
            ],
        },
    },
    player: {
        sneyrForgivesPlayer: {
            from: 'sneyr',
            text: 'Ну ладно прощу тебя',
            when: {
                requires: {
                    completed: 'ktsuperAskSneyr',
                    peer: 'ktsuper'
                }
            },
            replies: [
                {
                    text: 'ооо спасибо!',
                    replies: [
                        {
                            text: 'а не я передумал [block: "player"]'
                        }
                    ]
                },
            ],
        },
        WritePlayerBecauseHeMolodec: {
            from: 'sneyr',
            text: 'Красава |\\ ставлю лосяру |\\ респект',
            when: {
                requires: {
                    event: 'WritePlayerBecauseHeMolodec',
                    peer: 'heroka'
                }
            },
        },
        SendToyToPlayerPuppy: {
            from: 'heroka',
            text: 'Послушный песик [giveToy: "herokaToy"]',
            priority: 1,
            when: {
                requires: {
                    event: 'SendToyToPlayer',
                    peer: 'zyska'
                },
                recipientRemembers: 'playerIsPuppy',
                missingToy: 'herokaToy',
            },
        },
        SendToyToPlayer: {
            from: 'heroka',
            text: 'Спасибо😊 [giveToy: "herokaToy"]',
            when: {
                requires: {
                    event: 'SendToyToPlayer',
                    peer: 'zyska'
                },
                missingToy: 'herokaToy',
            },
        },
        sneyrWritePlayerWatafuckReally: {
            from: 'sneyr',
            text: 'Слышь меченый |\\ Я с тобой в игры не буду играть |\\ как говорится рука об руку |\\ клин клином вышибает |\\ а бля иди нахуй короч',
            when: {
                requires: {
                    event: 'sneyrWritePlayerWatafuckReally',
                    peer: 'ktsuper'
                }
            },
            replies: [
                {
                    text: 'Что случилось?',
                    replies: [
                        {
                            text: 'Мне тут птичка напела |\\ сказала то что ты тут слухи плохие распространяешь',
                            replies: [
                                {
                                    text: 'Я ничего не делал всмысле',
                                    replies: [
                                        {
                                            text: 'ктсуперу писал?',
                                            replies: [
                                                {
                                                    text: 'нет',
                                                    effects: {
                                                        trust: -10
                                                    },
                                                    replies: [
                                                        {
                                                            text: 'хм |\\ ах ты пиздабол'
                                                        }
                                                    ],
                                                },
                                                {
                                                    text: 'да',
                                                    replies: [
                                                        {
                                                            text: 'выводы сам делай',
                                                            replies: [
                                                                {
                                                                    text: 'прости пожалуйста',
                                                                    replies: [
                                                                        {
                                                                            text: 'Жалко у пчелки'
                                                                        },
                                                                    ],
                                                                },
                                                                {
                                                                    text: 'Я больше так не буду',
                                                                    replies: [
                                                                        {
                                                                            text: '[ignore]'
                                                                        }
                                                                    ],
                                                                },
                                                            ],
                                                        },
                                                    ],
                                                },
                                            ],
                                        },
                                    ],
                                },
                                {
                                    text: 'Прости пж',
                                    replies: [
                                        {
                                            text: 'А зачем ты вообще это сделал',
                                            replies: [
                                                {
                                                    text: 'хз',
                                                    replies: [
                                                        {
                                                            text: 'ты че ебень'
                                                        }
                                                    ]
                                                },
                                            ],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
                {
                    text: 'Прости пж что подставил тебя...',
                    replies: [
                        {
                            text: 'Нет🫵🫵🫵🫵🫵'
                        }
                    ]
                },
            ],
        },
        ktsuperThreat: {
            from: 'ktsuper',
            text: 'Мне тут передали то что ты снейра обидел |\\ все, забанят тебя',
            when: {
                requires: {
                    completed: 'writeKtsuperBecausePlayerHuesos',
                    peer: 'sneyr'
                }
            },
            replies: [
                {
                    text: 'А можно прощения попросить?',
                    replies: [
                        {
                            text: 'Сейчас спрошу',
                            effects: {
                                event: 'ktsuperAskSneyr'
                            }
                        }
                    ],
                },
                {
                    text: 'Ну и хуй с ним'
                },
            ],
        },
    },
    sneyr: {
        ktsuperWriteSneyrBecausePlayerIsLying: {
            from: 'ktsuper',
            text: 'Слышь',
            when: {
                requires: {
                    event: 'ktsuperWriteSneyrBecausePlayerIsLying',
                    peer: 'player'
                }
            },
            replies: [
                {
                    text: 'Да',
                    replies: [
                        {
                            text: 'Мне тут какой то тип пишет |\\ говорит то что ты меня мразью назвал',
                            replies: [
                                {
                                    text: 'Пиздабол',
                                    replies: [
                                        {
                                            text: 'Да я верю тебе, просто донес информацию',
                                            replies: [
                                                {
                                                    text: 'связь✊',
                                                    effects: {
                                                        event: 'sneyrWritePlayerWatafuckReally',
                                                    },
                                                },
                                            ],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            ],
        },
        ktsuperAskSneyr: {
            from: 'ktsuper',
            text: 'Он прощения просит',
            when: {
                requires: {
                    event: 'ktsuperAskSneyr',
                    peer: 'player'
                }
            },
            replies: [
                {
                    text: 'Ладно прощу гада [unblock: "player"]'
                }
            ],
        },
        herokaWriteSneyr: {
            from: 'heroka',
            text: 'Пламенный привет👋👋👋',
            when: {
                requires: {
                    event: 'herokaWriteSneyr',
                    peer: 'player'
                }
            },
            replies: [
                {
                    text: '❤️❤️❤️',
                    effects: {
                        event: 'WritePlayerBecauseHeMolodec'
                    },
                    replies: [
                        {
                            text: 'давай я тебе денег на булочку скину |\\ [wait: 20s] |\\ Ну не хочешь не надо',
                            replies: [
                                {
                                    text: 'ЭЭЭЭ ПОГОДИ СХУЯЛИ'
                                }
                            ],
                        },
                    ],
                },
            ],
        },
    },
    zyska: {
        relayHerokaLove: {
            from: 'player',
            text: 'Привет, Херока попросила передать тебе то что она тебя любит',
            replies: [
                {
                    text: '❤️❤️❤️',
                    effects: {
                        event: 'WriteHerokaBecauseSheTheBest'
                    }
                }
            ],
        },
    },
    heroka: {
        relaySneyrGreeting: {
            ...scenarioCharacterDialogues.heroka,
            from: 'player',
        },
        writeHerokaBecauseSheTheBest: {
            from: 'zyska',
            text: 'Херока я тоже тебя сильно люблю❤️❤️❤️',
            when: {
                requires: {
                    event: 'WriteHerokaBecauseSheTheBest',
                    peer: 'player'
                }
            },
            replies: [
                {
                    text: 'Давай целоваться ❤️❤️❤️',
                    effects: {
                        event: 'SendToyToPlayer'
                    }
                }
            ],
        },
    },
};

export function npcDialogueNodes(playerId: string, characterIds: string[]) {
    return compileDialogues(npcDialogues, playerId, characterIds);
}
