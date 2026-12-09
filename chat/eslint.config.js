import stylistic from '@stylistic/eslint-plugin';
import typescriptParser from '@typescript-eslint/parser';

export default [
    {
        files: [
            '**/*.{js,mjs,cjs,ts,tsx}'
        ],
        ignores: [
            'node_modules/**',
            'dist/**'
        ],
        languageOptions: {
            parser: typescriptParser,
            parserOptions: {
                ecmaVersion: 'latest',
                sourceType: 'module',
                ecmaFeatures: {
                    jsx: true,
                },
            },
        },
        plugins: {
            '@stylistic': stylistic,
        },
        rules: {
            '@stylistic/object-curly-newline': [
                'error',
                {
                    ObjectExpression: {
                        minProperties: 1,
                    },
                },
            ],
            '@stylistic/object-property-newline': [
                'error'
            ],
            '@stylistic/array-bracket-newline': [
                'error',
                {
                    minItems: 1,
                },
            ],
            '@stylistic/array-element-newline': [
                'error',
                'always'
            ],
            '@stylistic/indent': [
                'error',
                4,
                {
                    SwitchCase: 1,
                    ignoredNodes: [
                        'JSXElement',
                        'JSXElement > *',
                        'JSXAttribute',
                        'JSXIdentifier',
                        'JSXNamespacedName',
                        'JSXMemberExpression',
                        'JSXSpreadAttribute',
                        'JSXExpressionContainer',
                        'JSXOpeningElement',
                        'JSXClosingElement',
                        'JSXFragment',
                        'JSXOpeningFragment',
                        'JSXClosingFragment',
                        'JSXText',
                        'JSXEmptyExpression',
                        'JSXSpreadChild',
                    ],
                },
            ],
        },
    },
];
