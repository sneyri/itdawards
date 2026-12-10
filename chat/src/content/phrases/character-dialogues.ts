// Author dialogue trees from PHRASES.
import { scenarioCharacterDialogues } from './scenario-dialogues.ts';
export const characterDialogues = {
    "sneyr": [
        {
            "text": "как дела?",
            "replies": [
                {
                    "text": "Привет а ты кто?",
                    "conditions": [
                        "Если пишет незнакомый контакт"
                    ],
                    "replies": [
                        {
                            "text": "Я печенько)))",
                            "replies": [
                                {
                                    "text": "Когда попытался пошутить в новой компании [event: \"strangeContact: sender\"] [Написать кому то про странного типа]"
                                }
                            ]
                        },
                        {
                            "text": "Ты серьезно меня не знаешь? [respect -5]",
                            "replies": [
                                {
                                    "text": "В душе не ебу",
                                    "replies": [
                                        {
                                            "text": "Пиздец ты фрик [respect -10]"
                                        },
                                        {
                                            "text": "А ну лан, я {sender}"
                                        },
                                        {
                                            "text": "Ну честно сказать я тебя тоже не знаю |\\ Я {sender} а ты? [respect +5, trust +5]",
                                            "conditions": [
                                                "если sender не знает Sneyr"
                                            ],
                                            "replies": [
                                                {
                                                    "text": "Ну слушай я то ник вижу |\\ Но будем знакомы"
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        },
                        {
                            "text": "Я пишу познакомится |\\ А ник ты и так видишь [respect +15, trust +5]",
                            "conditions": [
                                "Если sender не знаком с Sneyr"
                            ],
                            "replies": [
                                {
                                    "text": "Аааа понял, ну ты мой ник тоже видишь |\\ Будем знакомы"
                                }
                            ]
                        }
                    ]
                },
                {
                    "text": "Все отлично!",
                    "conditions": [
                        "Если пишет знакомый контакт",
                        "Если новостей нету и настроение есть"
                    ],
                    "replies": [
                        {
                            "text": "А что, новости есть какие то?",
                            "replies": [
                                {
                                    "text": "Не, если что напишу"
                                }
                            ]
                        },
                        {
                            "text": "Ну и заебись [respect +5]"
                        }
                    ]
                },
                {
                    "text": "Ща не хочется общаться, в падлу чот",
                    "conditions": [
                        "Если новостей нету и настроения нету"
                    ],
                    "replies": [
                        {
                            "text": "И что? [respect -5]",
                            "replies": [
                                {
                                    "text": "ignore",
                                    "replies": [
                                        {
                                            "text": "Але? [respect -10]",
                                            "replies": [
                                                {
                                                    "text": "ignore"
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                },
                {
                    "text": "КООООРОРООЧ |\\ Хочу рассказать кое что",
                    "conditions": [
                        "Если есть новость",
                        "Если новость про ссору"
                    ],
                    "replies": [
                        {
                            "text": "Че такое?",
                            "replies": [
                                {
                                    "text": "Короче мне {target} написал |\\ Тип странный какой то, начал оскорбления писать с нихуя",
                                    "replies": [
                                        {
                                            "text": "А с чего вообще?",
                                            "replies": [
                                                {
                                                    "text": "Да я сам не понял",
                                                    "replies": [
                                                        {
                                                            "text": "Пиздец [respect +5]",
                                                            "replies": [
                                                                {
                                                                    "text": "Да вот и я о том же"
                                                                }
                                                            ]
                                                        }
                                                    ]
                                                }
                                            ]
                                        },
                                        {
                                            "text": "Может ты сам че то ему написал?",
                                            "replies": [
                                                {
                                                    "text": "Да нет"
                                                }
                                            ]
                                        },
                                        {
                                            "text": "А дай его контакт",
                                            "replies": [
                                                {
                                                    "text": "На [giveContact: target]",
                                                    "conditions": [
                                                        "Если sender не знаком с target",
                                                        "respect >= 70"
                                                    ]
                                                },
                                                {
                                                    "text": "А зачем тебе?",
                                                    "conditions": [
                                                        "respect < 70"
                                                    ],
                                                    "replies": [
                                                        {
                                                            "text": "Да пообщаться просто",
                                                            "replies": [
                                                                {
                                                                    "text": "Ну ладно [giveContact: target]"
                                                                }
                                                            ]
                                                        },
                                                        {
                                                            "text": "Да не важно",
                                                            "replies": [
                                                                {
                                                                    "text": "Ну тогда не дам"
                                                                }
                                                            ]
                                                        }
                                                    ]
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        },
                        {
                            "text": "Да мне похуй [respect -15]",
                            "replies": [
                                {
                                    "text": "😎🤙"
                                }
                            ]
                        }
                    ]
                },
                {
                    "text": "Да нормально |\\ Тут с {target} познакомился",
                    "conditions": [
                        "Если новость про новое знакомство"
                    ],
                    "replies": [
                        {
                            "text": "И как он тебе?",
                            "replies": [
                                {
                                    "text": "Да норм тип вроде",
                                    "conditions": [
                                        "Если отношение хорошее"
                                    ],
                                    "replies": [
                                        {
                                            "text": "Ну и хорошо [respect +5]",
                                            "replies": [
                                                {
                                                    "text": "Ага"
                                                }
                                            ]
                                        }
                                    ]
                                },
                                {
                                    "text": "Ну хазе",
                                    "conditions": [
                                        "Если отношение не очень"
                                    ],
                                    "replies": [
                                        {
                                            "text": "А что?",
                                            "replies": [
                                                {
                                                    "text": "Так в падлу писать если честно"
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        },
                        {
                            "text": "А дай контакт",
                            "replies": [
                                {
                                    "text": "Да без б |\\ На [giveContact: target]",
                                    "conditions": [
                                        "Если sender не знаком с target",
                                        "respect >= 60"
                                    ]
                                },
                                {
                                    "text": "Да я сам с ним только познакомился",
                                    "conditions": [
                                        "respect < 60"
                                    ]
                                }
                            ]
                        }
                    ]
                },
                {
                    "text": "Да заебись |\\ Мы кстати с {target} помирились",
                    "conditions": [
                        "Если новость про примирение"
                    ],
                    "replies": [
                        {
                            "text": "О нихуя, поздравляю [respect +10]",
                            "replies": [
                                {
                                    "text": "🤙😎"
                                }
                            ]
                        },
                        {
                            "text": "А че вы вообще срались?",
                            "replies": [
                                {
                                    "text": "Да из за хуйни какой то",
                                    "replies": [
                                        {
                                            "text": "Ну главное помирились [respect +5]",
                                            "replies": [
                                                {
                                                    "text": "Ну да"
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        },
                        {
                            "text": "Лучше бы не мирились [respect -10]",
                            "replies": [
                                {
                                    "text": "🫎🫎🫎"
                                }
                            ]
                        }
                    ]
                }
            ]
        }
    ],
    "ksani": [
        {
            "text": "Привет! Давай познакомимся?",
            "replies": [
                {
                    "text": "привеет",
                    "conditions": [
                        "Если пишет незнакомый контакт"
                    ],
                    "replies": [
                        {
                            "text": "Я {sender}",
                            "replies": [
                                {
                                    "text": "будем знакомы [respect +5]"
                                }
                            ]
                        },
                        {
                            "text": "Я твой фанат",
                            "replies": [
                                {
                                    "text": "ого",
                                    "replies": [
                                        {
                                            "text": "Можно автограф?",
                                            "replies": [
                                                {
                                                    "text": "куда расписаться"
                                                }
                                            ]
                                        },
                                        {
                                            "text": "Теперь ты популярная",
                                            "replies": [
                                                {
                                                    "text": "наконец то [respect +5]"
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        },
                        {
                            "text": "А ты че такая популярная?",
                            "replies": [
                                {
                                    "text": "у меня фанаты",
                                    "replies": [
                                        {
                                            "text": "А сколько?",
                                            "replies": [
                                                {
                                                    "text": "ты первый будешь"
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                },
                {
                    "text": "мы же знакомы",
                    "conditions": [
                        "Если пишет знакомый контакт"
                    ],
                    "replies": [
                        {
                            "text": "Давай еще раз",
                            "replies": [
                                {
                                    "text": "будем знакомы"
                                }
                            ]
                        },
                        {
                            "text": "А я забыл тебя [respect -5]",
                            "replies": [
                                {
                                    "text": "все хорошо больше не буду написывать пака",
                                    "replies": [
                                        {
                                            "text": "ДА Я ШУЧУ [respect +5]",
                                            "replies": [
                                                {
                                                    "text": "а"
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                }
            ]
        },
        {
            "text": "У тебя много друзей тут?",
            "replies": [
                {
                    "text": "ну есть",
                    "conditions": [
                        "Если есть контакты"
                    ],
                    "replies": [
                        {
                            "text": "А с кем больше всего общаешься?",
                            "replies": [
                                {
                                    "text": "с {target}",
                                    "conditions": [
                                        "Если есть персонаж с хорошим отношением"
                                    ],
                                    "replies": [
                                        {
                                            "text": "А познакомишь?",
                                            "replies": [
                                                {
                                                    "text": "давай [giveContact: target]",
                                                    "conditions": [
                                                        "Если sender не знаком с target",
                                                        "respect >= 60"
                                                    ]
                                                },
                                                {
                                                    "text": "а зачем тебе",
                                                    "conditions": [
                                                        "respect < 60"
                                                    ],
                                                    "replies": [
                                                        {
                                                            "text": "хочу подружиться",
                                                            "replies": [
                                                                {
                                                                    "text": "ну ладна [giveContact: target]"
                                                                }
                                                            ]
                                                        }
                                                    ]
                                                }
                                            ]
                                        },
                                        {
                                            "text": "А со мной?",
                                            "replies": [
                                                {
                                                    "text": "и с тобой [respect +5]",
                                                    "conditions": [
                                                        "respect >= 70"
                                                    ]
                                                },
                                                {
                                                    "text": "ну вот щас общаемся",
                                                    "conditions": [
                                                        "respect < 70"
                                                    ]
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        },
                        {
                            "text": "А я твой друг?",
                            "replies": [
                                {
                                    "text": "дааа [respect +5]",
                                    "conditions": [
                                        "respect >= 60"
                                    ]
                                },
                                {
                                    "text": "мы уже успели подружиться?",
                                    "conditions": [
                                        "respect < 60"
                                    ],
                                    "replies": [
                                        {
                                            "text": "Да",
                                            "replies": [
                                                {
                                                    "text": "ого"
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                }
            ]
        }
    ],
    "shurik": [
        {
            "text": "Привет! Можно познакомиться?",
            "replies": [
                {
                    "text": "Привет |\\ давай",
                    "conditions": [
                        "Если пишет незнакомый контакт"
                    ],
                    "replies": [
                        {
                            "text": "Я {sender}, недавно в итд",
                            "replies": [
                                {
                                    "text": "Как тебе тут?",
                                    "replies": [
                                        {
                                            "text": "Мне нравится, + ивент прикольный",
                                            "replies": [
                                                {
                                                    "text": "Ну и отлично [respect +5]"
                                                }
                                            ]
                                        },
                                        {
                                            "text": "Пока никого не знаю",
                                            "replies": [
                                                {
                                                    "text": "Ну это дело времени",
                                                    "replies": [
                                                        {
                                                            "text": "А можешь с кем нибудь познакомить?",
                                                            "replies": [
                                                                {
                                                                    "text": "Попробуй с {target} пообщаться [giveContact: target]",
                                                                    "conditions": [
                                                                        "Если есть неизвестные sender контакты"
                                                                    ]
                                                                },
                                                                {
                                                                    "text": "Даже не знаю кого предложить",
                                                                    "conditions": [
                                                                        "Если нет неизвестных sender контактов"
                                                                    ]
                                                                }
                                                            ]
                                                        }
                                                    ]
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        },
                        {
                            "text": "А ты же модератор?",
                            "replies": [
                                {
                                    "text": "Да, а что?",
                                    "replies": [
                                        {
                                            "text": "Просто спросил",
                                            "replies": [
                                                {
                                                    "text": "А, понял"
                                                }
                                            ]
                                        },
                                        {
                                            "text": "Забань {target} пожалуйста [respect -5]",
                                            "replies": [
                                                {
                                                    "text": "А причина какая?",
                                                    "replies": [
                                                        {
                                                            "text": "Да просто по приколу [trust -5]",
                                                            "replies": [
                                                                {
                                                                    "text": "Не"
                                                                }
                                                            ]
                                                        }
                                                    ]
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                },
                {
                    "text": "Заново знакомимся?",
                    "conditions": [
                        "Если пишет знакомый контакт"
                    ],
                    "replies": [
                        {
                            "text": "Да я забыл кто ты",
                            "replies": [
                                {
                                    "text": "Бывает"
                                }
                            ]
                        },
                        {
                            "text": "Да шучу я",
                            "replies": [
                                {
                                    "text": "Понял [respect +2]"
                                }
                            ]
                        }
                    ]
                }
            ]
        }
    ],
    "itdStatus": [
        {
            "text": "Привет! Кто тут в итд есть нормальный?",
            "replies": [
                {
                    "text": "а ты кто вообще",
                    "conditions": [
                        "Если пишет незнакомый контакт"
                    ],
                    "replies": [
                        {
                            "text": "Да познакомиться с кем нибудь хочу",
                            "replies": [
                                {
                                    "text": "а ну понятно [respect +5]",
                                    "replies": [
                                        {
                                            "text": "Ну так с кем?",
                                            "replies": [
                                                {
                                                    "text": "да кому угодно можешь, все добрые"
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        },
                        {
                            "text": "Тебе какая разница [respect -10]",
                            "replies": [
                                {
                                    "text": "ну ищи сам тогда"
                                }
                            ]
                        }
                    ]
                },
                {
                    "text": "ну с {target} попробуй",
                    "conditions": [
                        "Если пишет знакомый контакт",
                        "Если есть неизвестные sender контакты"
                    ],
                    "replies": [
                        {
                            "text": "Норм тип?",
                            "replies": [
                                {
                                    "text": "да вполне",
                                    "conditions": [
                                        "Если отношение хорошее"
                                    ],
                                    "replies": [
                                        {
                                            "text": "А дай контакт",
                                            "replies": [
                                                {
                                                    "text": "держи [giveContact: target]"
                                                }
                                            ]
                                        }
                                    ]
                                },
                                {
                                    "text": "ну хз |\\ сам решай",
                                    "conditions": [
                                        "Если отношение плохое"
                                    ],
                                    "replies": [
                                        {
                                            "text": "А контакт можешь дать?",
                                            "replies": [
                                                {
                                                    "text": "[giveContact: target]"
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        },
                        {
                            "text": "А контакт дашь?",
                            "replies": [
                                {
                                    "text": "да [giveContact: target]",
                                    "conditions": [
                                        "respect >= 60"
                                    ]
                                },
                                {
                                    "text": "а зачем тебе",
                                    "conditions": [
                                        "respect < 60"
                                    ],
                                    "replies": [
                                        {
                                            "text": "да просто пообщаться",
                                            "replies": [
                                                {
                                                    "text": "[giveContact: target]"
                                                }
                                            ]
                                        }
                                    ]
                                }
                            ]
                        },
                        {
                            "text": "Да он странный какой то",
                            "replies": [
                                {
                                    "text": "ну не общайся тогда"
                                }
                            ]
                        }
                    ]
                },
                {
                    "text": "ну ты вроде всех знаешь уже",
                    "conditions": [
                        "Если нет неизвестных sender контактов"
                    ],
                    "replies": [
                        {
                            "text": "И че мне делать",
                            "replies": [
                                {
                                    "text": "😔"
                                }
                            ]
                        }
                    ]
                }
            ]
        }
    ],
    aero: scenarioCharacterDialogues.aero,
};
