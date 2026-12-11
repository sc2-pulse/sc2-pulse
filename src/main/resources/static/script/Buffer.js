class Buffer
{

    constructor(toggleClass, attribute, itemGetter, updateModel, updateView)
    {
        this.toggleClass = toggleClass;
        this.attribute = attribute;
        this.updateModel = updateModel;
        this.updateView = updateView;
        this.itemGetter = itemGetter;
        this.buffer = new Map();
    }

    update()
    {
        this.updateModel(this);
        this.updateView(this);
        // React rows render their toggles from the buffer (legacy-bridge/legacyBuffer).
        window.dispatchEvent(new Event("sc2pulse:bufferchange"));
    }

    add(item)
    {
        this.buffer.set(item.id, item);
        this.update();
    }

    remove(item)
    {
        this.buffer.delete(item.id);
        this.update();
    }

    clear()
    {
        this.buffer.clear();
        document.querySelectorAll("." + this.toggleClass + '.remove' + Buffer.LEGACY_ONLY)
            .forEach(e=>e.classList.replace("remove", "add"));
        this.update();
    }

    static toggle(buf, evt)
    {
        Buffer.toggleItem(buf, buf.itemGetter(evt.target), evt.target.classList.contains("remove"));
    }

    static toggleItem(buf, item, remove = buf.buffer.has(item.id))
    {
        const selector = '[' + buf.attribute + '="' + item.id + '"] .' + buf.toggleClass + Buffer.LEGACY_ONLY;
        if(remove) {
            buf.remove(item);
            document.querySelectorAll(selector).forEach(e=>{
                e.classList.remove("remove");
                e.classList.add("add");
            });
        } else {
            buf.add(item);
            document.querySelectorAll(selector).forEach(e=>{
                e.classList.add("remove");
                e.classList.remove("add");
            });
        }
    }

}

// Toggles rendered by React islands are not touched.
Buffer.LEGACY_ONLY = ":not([data-react-root] *)";
