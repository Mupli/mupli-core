
Inhritance Structure ("api" example):
apps.json
    - APP: api          - reads  /app/{appname}/{api} 
        - api           - then reads api/src
        - m2.init       - m2/src  (appPath)
            - api       - m2/src/api
            - m1.init   - m1/src (appPath)
                - api   - m1/src/api

## Lifecycles 

- init 
- services 
- contexts (only root modules use this. note "security" i added ctx level )
- routes 

Note: why context step is only on root
    - we would end up with a lot of replication for every request

### Example inheritance structure: 
root (apps.json) -> M2 -> M1

###  Before Init 

1. Application scan apps.json 
2. Read all modules and nested modules from the LOWEST level : 
    - [...nested modules of M1 , module M1, neested modules of M2, M2, .... ]
3. Based on that create namespaces for NamespaceContext in the order from ROOT (HEIGHEST) level; 
    - M2, modules M2, M1..

### Init 
Order of the init is from root to leafs. 

0. root (engine processing)
1. M2 - init 
2. M2 modules..
3. M1 - init 

**Important**: 
In case of collisions in statefull package, we should not allow to override root (M2) data. 

Note: this was done so there will be no double processing of things that can be overriden in the namespace data. 

### How Config works 
Processing starts from the root overriding previous configs. 
1. Root/config/
2.  previous overriden (1.) by: Module/config/
3. previous overriden (2.) by: app/[appName]/config/ 


## Api examples 


    /*
     * @param {string} appName
     * @param {BootConfig} config 
     * @param {NamespaceContext} ctxData 
     */
    async init(appName, config, ctxData) {...}