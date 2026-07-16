"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.contextMessages = contextMessages;
function contextMessages(context) {
    if (typeof context === 'string')
        return [{ role: 'user', content: context }];
    const values = Array.isArray(context)
        ? context
        : context?.messages;
    if (!Array.isArray(values))
        return [];
    return values.flatMap((value) => {
        if (typeof value === 'string')
            return [{ role: 'user', content: value }];
        if (typeof value?.role !== 'string' || typeof value?.content !== 'string')
            return [];
        return [{ role: value.role, content: value.content }];
    });
}
//# sourceMappingURL=LLMClient.js.map