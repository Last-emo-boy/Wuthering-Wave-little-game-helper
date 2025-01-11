#include <bits/stdc++.h>
using namespace std;

/**
 * 在状态空间上做 BFS，保证找到最少操作数（绝对最优），
 * 加入了 maxSteps 限制，以及在 BFS 中加了 "进度输出"。
 *
 * 颜色编码：1=蓝色(Blue), 2=红色(Red), 3=黄色(Yellow), 4=绿色(Green)
 */

// 一次染色操作的记录(0-based坐标)
struct Operation {
    int sx, sy;     // flood fill 起点坐标
    int newColor;   // 要染成的颜色
};

// 将二维网格转换成字符串，以便在 BFS 中作为状态标识
string boardToString(const vector<vector<int>> &board) {
    // 这里只支持 1~4，直接用 '1'...'4' 存入字符串
    ostringstream oss;
    int n = (int)board.size();
    int m = (int)board[0].size();
    for(int i=0; i<n; i++){
        for(int j=0; j<m; j++){
            oss << board[i][j];
        }
    }
    return oss.str();
}

// 将状态字符串还原成二维网格
vector<vector<int>> stringToBoard(const string &s, int n, int m) {
    vector<vector<int>> board(n, vector<int>(m,0));
    int idx = 0;
    for(int i=0; i<n; i++){
        for(int j=0; j<m; j++){
            board[i][j] = s[idx] - '0'; // '1'...'4' -> 1..4
            idx++;
        }
    }
    return board;
}

// 判断画布是否全部是 targetColor
bool allIsTargetColor(const vector<vector<int>> &board, int targetColor) {
    for(auto &row : board){
        for(auto c : row){
            if(c != targetColor) return false;
        }
    }
    return true;
}

// 从 (sx,sy) 开始，把 oldColor Flood Fill 成 newColor
void floodFill(vector<vector<int>> &board, int sx, int sy, int oldColor, int newColor){
    if(oldColor == newColor) return;  // 无效操作
    int n = board.size();
    int m = board[0].size();
    if(board[sx][sy] != oldColor) return;

    static int dirs[4][2] = {{1,0},{-1,0},{0,1},{0,-1}};
    queue<pair<int,int>>q;
    board[sx][sy] = newColor;
    q.push({sx, sy});

    while(!q.empty()){
        auto [cx, cy] = q.front();
        q.pop();
        for(auto &d : dirs){
            int nx = cx + d[0];
            int ny = cy + d[1];
            if(nx<0||nx>=n||ny<0||ny>=m) continue;
            if(board[nx][ny] == oldColor){
                board[nx][ny] = newColor;
                q.push({nx, ny});
            }
        }
    }
}

// BFS 队列里的元素：状态字符串 + 已用步数 depth
struct State {
    string s;
    int depth;
};

int main(){

    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // 1. 从 input.txt 读取输入
    ifstream fin("input.txt");
    if(!fin.is_open()){
        cerr << "无法打开 input.txt，请检查文件是否存在。\n";
        return 1;
    }
    int n, m, maxSteps, targetColor;
    fin >> n >> m >> maxSteps >> targetColor;  // 形如: 3 3 5 2
    vector<vector<int>> startBoard(n, vector<int>(m));
    for(int i=0; i<n; i++){
        for(int j=0; j<m; j++){
            fin >> startBoard[i][j]; // 1~4
        }
    }
    fin.close();

    // 如果已经全是目标色，输出 0
    if(allIsTargetColor(startBoard, targetColor)){
        cout << 0 << "\n";
        return 0;
    }

    // 2. 做 BFS：状态 = 当前画布排布，用字符串表示
    string startState = boardToString(startBoard);

    queue<State>q;
    q.push({startState, 0});

    // parent 用来记录该状态从哪个状态过来 + 做了什么操作
    // key   : 状态字符串
    // value : pair<上一状态字符串, Operation>
    unordered_map<string, pair<string, Operation>> parent;
    parent[startState] = { "", { -1, -1, -1} };

    unordered_set<string> visited;
    visited.insert(startState);

    bool found = false;
    string goalState;

    // 新增：用于显示BFS进度
    long long expansions = 0;   // 记录已访问状态数
    const long long printInterval = 10000; // 每隔多少次扩展打印一行

    // BFS
    while(!q.empty()){
        auto [curState, depth] = q.front();
        q.pop();

        expansions++; // 又取出了一个状态进行扩展
        if(expansions % printInterval == 0){
            // 打印到标准错误流，确保不会和正常输出混淆
            cerr << "[BFS Progress] expansions=" << expansions 
                 << ", current_depth=" << depth << "\n";
        }

        // 如果当前步数已经到了 maxSteps，就不能再继续扩展
        // 但仍要先检查是不是目标
        if(depth > maxSteps){
            // 说明已经超过允许步数了，不再扩展
            continue;
        }

        vector<vector<int>> curBoard = stringToBoard(curState, n, m);

        // 检查是否已经全是 targetColor
        if(allIsTargetColor(curBoard, targetColor)){
            found = true;
            goalState = curState;
            break;
        }

        // 如果 depth == maxSteps，还不能再扩展了
        if(depth == maxSteps) {
            continue;
        }

        // 枚举可能的操作
        for(int x=0; x<n; x++){
            for(int y=0; y<m; y++){
                int oldColor = curBoard[x][y];
                // 颜色范围 1..4
                for(int newC = 1; newC <=4; newC++){
                    if(newC == oldColor) continue;

                    auto nxtBoard = curBoard;
                    floodFill(nxtBoard, x, y, oldColor, newC);

                    string nxtState = boardToString(nxtBoard);
                    if(!visited.count(nxtState)){
                        visited.insert(nxtState);
                        parent[nxtState] = { curState, Operation{x,y,newC} };
                        q.push({nxtState, depth+1});
                    }
                }
            }
        }
    }

    // BFS 结束
    // 如果我们在 maxSteps 步之内找到了全目标色，则 found=true
    if(!found){
        // 表示无法在 maxSteps 步以内全部染成 targetColor
        cout << 0 << "\n";
        return 0;
    }

    // 回溯输出操作序列
    vector<Operation> ops;
    {
        // 从 goalState 回溯
        string cur = goalState;
        while(true){
            auto &pp = parent[cur];
            string preState = pp.first;
            Operation op = pp.second;
            if(preState == ""){
                break;
            }
            ops.push_back(op);
            cur = preState;
        }
    }
    // 逆序(因为是从目标倒推)
    reverse(ops.begin(), ops.end());

    // 输出操作数
    cout << ops.size() << "\n";
    // 输出每一步操作 (0-based 坐标)
    for(auto &op : ops){
        cout << op.sx << " " << op.sy << " " << op.newColor << "\n";
    }

    return 0;
}
